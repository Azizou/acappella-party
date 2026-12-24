import { LookaheadScheduler, type SchedulerConfig, type SchedulerTickEvent } from './Scheduler';
import { VocalRecorder } from './Recorder';
import { PitchDetector } from './PitchDetector';
import { ReferenceTone } from './ReferenceTone';
import { createProceduralReverbImpulse, createTrackChain, type TrackNodeChain } from './TrackGraph';
import { estimateLatencyFromClaps } from './Calibration';
import { alignTakeToLoop } from '../utils/schedulerMath';
import type { NoteName, PitchReading, ScaleType, VocalTrack } from '../types';

export interface MicOptions {
  noisyEnvironmentMode: boolean;
}

interface ActiveTrackPlayback {
  source: AudioBufferSourceNode;
  chain: TrackNodeChain;
}

/**
 * Headless AudioEngine singleton completely decoupled from React rendering.
 * Manages AudioContext lifecycle, master limiter bus, shared convolution reverb,
 * mic capture/monitoring, real-time analyser nodes, pitch detection, playback,
 * quantized recording, and latency calibration.
 */
class AudioEngineImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private reverbInput: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private metronomeGain: GainNode | null = null;

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micMonitorGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  private scheduler: LookaheadScheduler;
  private recorder = new VocalRecorder();
  private pitchDetector = new PitchDetector();
  private referenceTone = new ReferenceTone();

  private activeSources = new Map<string, ActiveTrackPlayback>();
  private micTimeBuffer = new Float32Array(2048);
  private masterFreqBuffer = new Uint8Array(256);
  private masterTimeBuffer = new Uint8Array(256);

  private monitoringEnabled = false;
  private lastMicOptions: MicOptions = { noisyEnvironmentMode: false };

  public onTick?: (event: SchedulerTickEvent) => void;
  public onLoopBoundary?: (loopStartTime: number) => void;
  public onCountInComplete?: (loopStartTime: number) => void;

  constructor() {
    this.scheduler = new LookaheadScheduler({
      bpm: 112,
      timeSignature: '4/4',
      loopBars: 4,
      countInBars: 1,
      metronomeEnabled: true,
    });
    this.scheduler.onTick = (ev) => this.onTick?.(ev);
    this.scheduler.onLoopBoundary = (t) => this.onLoopBoundary?.(t);
    this.scheduler.onCountInComplete = (t) => this.onCountInComplete?.(t);
  }

  /**
   * Ensure AudioContext exists and is unlocked (safe for iOS/Safari gesture handlers).
   */
  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.buildMasterGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private buildMasterGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.9;

    // Brick-wall limiter to prevent clipping when multiple voices stack
    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -1.5;
    this.masterLimiter.knee.value = 0;
    this.masterLimiter.ratio.value = 20;
    this.masterLimiter.attack.value = 0.002;
    this.masterLimiter.release.value = 0.08;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 512;
    this.masterAnalyser.smoothingTimeConstant = 0.78;
    this.masterFreqBuffer = new Uint8Array(this.masterAnalyser.frequencyBinCount);
    this.masterTimeBuffer = new Uint8Array(this.masterAnalyser.frequencyBinCount);

    // Shared procedural Convolution Reverb bus
    this.reverbInput = ctx.createGain();
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = createProceduralReverbImpulse(ctx, 1.9, 2.6);
    this.reverbWet = ctx.createGain();
    this.reverbWet.gain.value = 0.36;

    this.reverbInput.connect(this.reverbConvolver);
    this.reverbConvolver.connect(this.reverbWet);
    this.reverbWet.connect(this.masterGain);

    this.metronomeGain = ctx.createGain();
    this.metronomeGain.gain.value = 0.8;
    this.metronomeGain.connect(this.masterGain);

    this.masterGain.connect(this.masterLimiter);
    this.masterLimiter.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);
  }

  public get contextState(): AudioContextState | 'uninitialized' {
    return this.ctx?.state ?? 'uninitialized';
  }

  public get sampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  public get hasMic(): boolean {
    return Boolean(this.micStream && this.micStream.active);
  }

  public get captureMode(): 'worklet' | 'mediarecorder' {
    return this.recorder.captureMode;
  }

  public setMasterVolume(volume: number): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1.2, volume)), this.ctx.currentTime, 0.02);
    }
  }

  public setMonitoringEnabled(enabled: boolean): void {
    this.monitoringEnabled = enabled;
    if (this.micMonitorGain && this.ctx) {
      this.micMonitorGain.gain.setTargetAtTime(enabled ? 0.65 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public updateSchedulerConfig(partial: Partial<SchedulerConfig>): void {
    this.scheduler.updateConfig(partial);
  }

  /**
   * Request microphone permission with clean vocal capture defaults
   * (or echo/noise suppression enabled for noisy party environments).
   */
  public async requestMicrophone(options: MicOptions): Promise<{ ok: true; mode: 'worklet' | 'mediarecorder' } | { ok: false; error: string }> {
    if (!navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        error: 'Microphone API is unavailable in this browser. Use HTTPS or localhost.',
      };
    }

    const ctx = await this.ensureContext();
    this.lastMicOptions = options;
    this.releaseMicrophone();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: options.noisyEnvironmentMode,
          noiseSuppression: options.noisyEnvironmentMode,
          autoGainControl: options.noisyEnvironmentMode,
          channelCount: 1,
        },
      });
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);

      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 2048;
      this.micAnalyser.smoothingTimeConstant = 0.25;
      this.micTimeBuffer = new Float32Array(this.micAnalyser.fftSize);

      this.micMonitorGain = ctx.createGain();
      this.micMonitorGain.gain.value = this.monitoringEnabled ? 0.65 : 0;

      this.micSource.connect(this.micAnalyser);
      this.micSource.connect(this.micMonitorGain);
      if (this.masterGain) {
        this.micMonitorGain.connect(this.masterGain);
      }

      const mode = await this.recorder.attachStream(ctx, stream);
      return { ok: true, mode };
    } catch (err) {
      const domErr = err as DOMException;
      if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
        return {
          ok: false,
          error: 'Microphone permission was denied. Enable mic access in browser settings to record vocals.',
        };
      }
      if (domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError') {
        return {
          ok: false,
          error: 'No microphone found on this device. Connect a mic or load the Demo Jam.',
        };
      }
      return {
        ok: false,
        error: domErr?.message || 'Unable to access microphone.',
      };
    }
  }

  public get micOptions(): MicOptions {
    return this.lastMicOptions;
  }

  public releaseMicrophone(): void {
    this.recorder.detach();
    try {
      this.micSource?.disconnect();
      this.micMonitorGain?.disconnect();
      this.micAnalyser?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.micSource = null;
    this.micMonitorGain = null;
    this.micAnalyser = null;
  }

  /**
   * Detect live pitch from the microphone analyser buffer.
   */
  public detectLivePitch(keyRoot: NoteName, scale: ScaleType): PitchReading | null {
    if (!this.micAnalyser || !this.ctx || this.ctx.state !== 'running') return null;
    this.micAnalyser.getFloatTimeDomainData(this.micTimeBuffer);
    return this.pitchDetector.detect(this.micTimeBuffer, this.ctx.sampleRate, keyRoot, scale);
  }

  /**
   * Return normalized mic input level [0..1] for level meters.
   */
  public getMicLevel(): number {
    if (!this.micAnalyser) return 0;
    this.micAnalyser.getFloatTimeDomainData(this.micTimeBuffer);
    let sum = 0;
    for (let i = 0; i < this.micTimeBuffer.length; i++) {
      sum += this.micTimeBuffer[i] * this.micTimeBuffer[i];
    }
    const rms = Math.sqrt(sum / this.micTimeBuffer.length);
    return Math.min(1, rms * 4.5);
  }

  /**
   * Return master frequency/time data for the 60fps canvas visualizer.
   */
  public getMasterVisualizerData(): { frequency: Uint8Array; waveform: Uint8Array } | null {
    if (!this.masterAnalyser) return null;
    this.masterAnalyser.getByteFrequencyData(this.masterFreqBuffer);
    this.masterAnalyser.getByteTimeDomainData(this.masterTimeBuffer);
    return {
      frequency: this.masterFreqBuffer,
      waveform: this.masterTimeBuffer,
    };
  }

  /**
   * Start playback of all tracks in sync with the lookahead scheduler.
   */
  public async startTransport(
    tracks: VocalTrack[],
    buffers: Map<string, AudioBuffer>,
    withCountIn: boolean,
  ): Promise<number> {
    const ctx = await this.ensureContext();
    this.stopTrackSources();
    const clickDest = this.metronomeGain ?? ctx.destination;
    const loopStartTime = this.scheduler.start(ctx, clickDest, withCountIn);
    this.scheduleLoopTracks(tracks, buffers, loopStartTime);
    return loopStartTime;
  }

  /**
   * Schedule all track buffers to begin precisely at loopStartTime and loop cleanly.
   */
  public scheduleLoopTracks(
    tracks: VocalTrack[],
    buffers: Map<string, AudioBuffer>,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbInput) return;
    this.stopTrackSources();

    const anySolo = tracks.some((t) => t.hasAudio && t.solo);
    for (const track of tracks) {
      if (!track.hasAudio) continue;
      const buf = buffers.get(track.id);
      if (!buf) continue;
      const isMuted = anySolo ? !track.solo : track.mute;
      const chain = createTrackChain(
        this.ctx,
        this.masterGain,
        this.reverbInput,
        track.fx,
        track.volume,
        track.pan,
        isMuted,
      );
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(chain.input);
      src.start(Math.max(this.ctx.currentTime, startTime));
      this.activeSources.set(track.id, { source: src, chain });
    }
  }

  /**
   * Live-update a track's mute/solo/volume/pan/FX parameters without interrupting playback.
   */
  public syncTrackMix(tracks: VocalTrack[]): void {
    if (!this.ctx) return;
    const anySolo = tracks.some((t) => t.hasAudio && t.solo);
    const now = this.ctx.currentTime;

    for (const track of tracks) {
      const entry = this.activeSources.get(track.id);
      if (!entry) continue;
      const isMuted = anySolo ? !track.solo : track.mute;
      entry.chain.fader.gain.setTargetAtTime(isMuted ? 0 : track.volume, now, 0.015);
      entry.chain.panner.pan.setTargetAtTime(track.pan, now, 0.015);
      entry.chain.eqLow.gain.setTargetAtTime(track.fx.eqLowGain, now, 0.02);
      entry.chain.eqMid.gain.setTargetAtTime(track.fx.eqMidGain, now, 0.02);
      entry.chain.eqHigh.gain.setTargetAtTime(track.fx.eqHighGain, now, 0.02);
      entry.chain.compressor.threshold.setTargetAtTime(track.fx.compThreshold, now, 0.02);
      entry.chain.compressor.ratio.setTargetAtTime(track.fx.compRatio, now, 0.02);
      entry.chain.reverbSend.gain.setTargetAtTime(isMuted ? 0 : track.fx.reverbSend, now, 0.02);
    }
  }

  public stopTransport(): void {
    this.scheduler.stop();
    this.stopTrackSources();
  }

  private stopTrackSources(): void {
    for (const { source, chain } of this.activeSources.values()) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
      chain.dispose();
    }
    this.activeSources.clear();
  }

  public startRecordingCapture(): void {
    this.recorder.start();
  }

  public async stopRecordingCaptureAndAlign(
    targetLoopDurationSec: number,
    latencyOffsetMs: number,
  ): Promise<{ buffer: AudioBuffer; channels: Float32Array[]; sampleRate: number } | null> {
    const ctx = await this.ensureContext();
    const { samples, sampleRate } = await this.recorder.stop();
    if (samples.length === 0) return null;

    const aligned = alignTakeToLoop(samples, sampleRate, targetLoopDurationSec, latencyOffsetMs);
    const buffer = ctx.createBuffer(1, aligned.length, sampleRate);
    buffer.getChannelData(0).set(aligned);
    return { buffer, channels: [aligned], sampleRate };
  }

  public async playReferenceNote(note: NoteName, octave = 4): Promise<void> {
    const ctx = await this.ensureContext();
    if (!this.masterGain) return;
    this.referenceTone.playNote(ctx, this.masterGain, note, octave);
  }

  public async playReferenceChord(keyRoot: NoteName, scale: ScaleType, octave = 4): Promise<void> {
    const ctx = await this.ensureContext();
    if (!this.masterGain) return;
    this.referenceTone.playChord(ctx, this.masterGain, keyRoot, scale, octave);
  }

  /**
   * Convert planar Float32Array channels into a live AudioBuffer.
   */
  public async createAudioBufferFromChannels(channels: Float32Array[], sampleRate: number): Promise<AudioBuffer> {
    const ctx = await this.ensureContext();
    const len = channels[0]?.length ?? 1;
    const buffer = ctx.createBuffer(channels.length, len, sampleRate);
    for (let ch = 0; ch < channels.length; ch++) {
      buffer.getChannelData(ch).set(channels[ch]);
    }
    return buffer;
  }

  /**
   * Run a 4-beat clap test to automatically estimate round-trip latency.
   */
  public async runClapCalibration(): Promise<{ ok: true; latencyMs: number } | { ok: false; error: string }> {
    if (!this.hasMic) {
      const micRes = await this.requestMicrophone(this.lastMicOptions);
      if (!micRes.ok) return micRes;
    }
    const ctx = await this.ensureContext();
    const clickDest = this.metronomeGain ?? ctx.destination;

    const intervalSec = 0.65;
    const startOffset = 0.25;
    const tickTimes = [0, 1, 2, 3].map((i) => startOffset + i * intervalSec);

    this.recorder.start();
    const baseTime = ctx.currentTime;
    for (const rel of tickTimes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250, baseTime + rel);
      gain.gain.setValueAtTime(0.0001, baseTime + rel);
      gain.gain.linearRampToValueAtTime(0.45, baseTime + rel + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + rel + 0.05);
      osc.connect(gain);
      gain.connect(clickDest);
      osc.start(baseTime + rel);
      osc.stop(baseTime + rel + 0.055);
    }

    const totalMs = (startOffset + 4 * intervalSec + 0.35) * 1000;
    await new Promise((r) => window.setTimeout(r, totalMs));
    const { samples, sampleRate } = await this.recorder.stop();

    const estimated = estimateLatencyFromClaps(samples, sampleRate, tickTimes);
    if (estimated === null) {
      return {
        ok: false,
        error: 'Could not hear clear claps. Try clapping louder closer to the mic or adjust manually.',
      };
    }
    return { ok: true, latencyMs: estimated };
  }

  public dispose(): void {
    this.stopTransport();
    this.referenceTone.stop();
    this.releaseMicrophone();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngineImpl();
