import { getLoopDurationSeconds, getSecondsPerBeat } from '../utils/schedulerMath';
import { midiToFrequency, noteToMidi } from '../utils/pitchMath';
import { extractPeaks } from '../utils/waveform';
import { VOCAL_ROLES } from '../utils/prompts';
import type { LoopBars, NoteName, ScaleType, TimeSignature, VocalTrack } from '../types';

export interface DemoJamBundle {
  tracks: VocalTrack[];
  buffers: Map<string, AudioBuffer>;
}

/**
 * Generates an instant synthesized vocal-like demo jam (bassline, harmony chord pad,
 * beatbox groove, and lead melody) so users can test the mixer, FX, and export
 * immediately without needing to record first.
 */
export async function generateDemoJam(
  bpm: number,
  keyRoot: NoteName,
  scale: ScaleType,
  timeSignature: TimeSignature,
  loopBars: LoopBars,
  sampleRate = 44100,
): Promise<DemoJamBundle> {
  const loopDuration = getLoopDurationSeconds(bpm, loopBars, timeSignature);
  const secPerBeat = getSecondsPerBeat(bpm, timeSignature);
  const isMinor = scale.toLowerCase().includes('minor') || scale === 'Dorian' || scale === 'Blues';

  const rootBass = noteToMidi(keyRoot, 2);
  const rootPad = noteToMidi(keyRoot, 4);
  const thirdOffset = isMinor ? 3 : 4;
  const fifthOffset = 7;

  const [bassBuf, beatBuf, harmonyBuf, leadBuf] = await Promise.all([
    renderBass(sampleRate, loopDuration, secPerBeat, rootBass, isMinor),
    renderBeatbox(sampleRate, loopDuration, secPerBeat),
    renderHarmonyPad(sampleRate, loopDuration, secPerBeat, rootPad, thirdOffset, fifthOffset, isMinor),
    renderLeadMelody(sampleRate, loopDuration, secPerBeat, rootPad, thirdOffset, fifthOffset),
  ]);

  const now = Date.now();
  const tracks: VocalTrack[] = [
    {
      id: 'demo-beatbox',
      name: 'Vocal Beatbox',
      role: 'Beatbox',
      color: VOCAL_ROLES.Beatbox.color,
      singerName: 'Demo Bot',
      mute: false,
      solo: false,
      volume: 0.85,
      pan: 0,
      fx: { eqLowGain: 2, eqMidGain: 0, eqHighGain: 3, compThreshold: -18, compRatio: 4, reverbSend: 0.08 },
      duration: loopDuration,
      peaks: extractPeaks([beatBuf.getChannelData(0)], 110),
      hasAudio: true,
      canUndo: false,
      createdAt: now,
    },
    {
      id: 'demo-bass',
      name: 'Sub Vocal Bass',
      role: 'Bass',
      color: VOCAL_ROLES.Bass.color,
      singerName: 'Demo Bot',
      mute: false,
      solo: false,
      volume: 0.82,
      pan: -0.08,
      fx: { eqLowGain: 4, eqMidGain: -1, eqHighGain: -3, compThreshold: -20, compRatio: 4, reverbSend: 0.1 },
      duration: loopDuration,
      peaks: extractPeaks([bassBuf.getChannelData(0)], 110),
      hasAudio: true,
      canUndo: false,
      createdAt: now + 1,
    },
    {
      id: 'demo-harmony',
      name: 'Ooh Choir Pad',
      role: 'Harmony',
      color: VOCAL_ROLES.Harmony.color,
      singerName: 'Demo Trio',
      mute: false,
      solo: false,
      volume: 0.68,
      pan: 0.18,
      fx: { eqLowGain: -2, eqMidGain: 1, eqHighGain: 2, compThreshold: -22, compRatio: 3, reverbSend: 0.52 },
      duration: loopDuration,
      peaks: extractPeaks([harmonyBuf.getChannelData(0)], 110),
      hasAudio: true,
      canUndo: false,
      createdAt: now + 2,
    },
    {
      id: 'demo-lead',
      name: 'Lead Hook',
      role: 'Lead',
      color: VOCAL_ROLES.Lead.color,
      singerName: 'Demo Star',
      mute: false,
      solo: false,
      volume: 0.78,
      pan: -0.1,
      fx: { eqLowGain: -1, eqMidGain: 2, eqHighGain: 2.5, compThreshold: -18, compRatio: 3.5, reverbSend: 0.34 },
      duration: loopDuration,
      peaks: extractPeaks([leadBuf.getChannelData(0)], 110),
      hasAudio: true,
      canUndo: false,
      createdAt: now + 3,
    },
  ];

  const buffers = new Map<string, AudioBuffer>([
    ['demo-beatbox', beatBuf],
    ['demo-bass', bassBuf],
    ['demo-harmony', harmonyBuf],
    ['demo-lead', leadBuf],
  ]);

  return { tracks, buffers };
}

async function renderBass(
  sampleRate: number,
  duration: number,
  secPerBeat: number,
  rootMidi: number,
  isMinor: boolean,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * duration), sampleRate);
  const pattern = isMinor ? [0, 0, -2, -2, -4, -4, -5, -5] : [0, 0, -3, -3, -7, -7, -5, -5];
  const stepDur = secPerBeat * 2;
  let t = 0;
  let idx = 0;
  while (t < duration - 0.05) {
    const semi = pattern[idx % pattern.length];
    const freq = midiToFrequency(rootMidi + semi);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + Math.min(stepDur, 0.35));

    const noteEnd = Math.min(duration, t + stepDur * 0.85);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.42, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.24, t + stepDur * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc2.start(t);
    osc.stop(noteEnd + 0.02);
    osc2.stop(noteEnd + 0.02);

    t += stepDur;
    idx++;
  }
  return ctx.startRendering();
}

async function renderBeatbox(sampleRate: number, duration: number, secPerBeat: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * duration), sampleRate);
  const noiseBuffer = ctx.createBuffer(1, Math.ceil(sampleRate * 0.2), sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  for (let i = 0; i < nd.length; i++) {
    nd[i] = Math.random() * 2 - 1;
  }

  let step = 0;
  let t = 0;
  const subStep = secPerBeat / 2; // Eighth notes
  while (t < duration - 0.02) {
    const pos = step % 8;
    // Vocal kick on 1 & 2.5 & 3
    if (pos === 0 || pos === 3 || pos === 4) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.55, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }
    // Vocal snare ("pf") on 2 & 4
    if (pos === 2 || pos === 6) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1700, t);
      bp.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.12);
    }
    // Hi-hat ("tss") on every eighth
    {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6200, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(pos % 2 === 1 ? 0.13 : 0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.05);
    }
    t += subStep;
    step++;
  }
  return ctx.startRendering();
}

async function renderHarmonyPad(
  sampleRate: number,
  duration: number,
  secPerBeat: number,
  rootMidi: number,
  thirdOffset: number,
  fifthOffset: number,
  isMinor: boolean,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * duration), sampleRate);
  const chords = isMinor
    ? [
        [0, thirdOffset, fifthOffset],
        [-2, 2, 5],
        [-4, 0, 3],
        [-5, -1, 2],
      ]
    : [
        [0, thirdOffset, fifthOffset],
        [-3, 0, 4],
        [-7, -3, 0],
        [-5, -1, 2],
      ];

  const chordDur = secPerBeat * 4;
  let t = 0;
  let idx = 0;
  while (t < duration - 0.05) {
    const chord = chords[idx % chords.length];
    const end = Math.min(duration, t + chordDur);
    for (const semi of chord) {
      const osc = ctx.createOscillator();
      const formant = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFrequency(rootMidi + semi), t);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(620, t);
      formant.Q.value = 1.4;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.12);
      gain.gain.setValueAtTime(0.12, Math.max(t + 0.13, end - 0.18));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(end + 0.02);
    }
    t += chordDur;
    idx++;
  }
  return ctx.startRendering();
}

async function renderLeadMelody(
  sampleRate: number,
  duration: number,
  secPerBeat: number,
  rootMidi: number,
  thirdOffset: number,
  fifthOffset: number,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * duration), sampleRate);
  const melody: Array<{ semi: number; beats: number } | null> = [
    { semi: fifthOffset, beats: 1 },
    { semi: thirdOffset, beats: 0.5 },
    { semi: fifthOffset, beats: 0.5 },
    { semi: 12, beats: 1.5 },
    null,
    { semi: fifthOffset, beats: 1 },
    { semi: thirdOffset, beats: 1 },
    { semi: 0, beats: 1.5 },
    null,
  ];
  let t = 0;
  let i = 0;
  while (t < duration - 0.05) {
    const note = melody[i % melody.length];
    const dur = (note ? note.beats : 0.5) * secPerBeat;
    if (note) {
      const end = Math.min(duration, t + dur * 0.92);
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const freq = midiToFrequency(rootMidi + note.semi);
      osc.frequency.setValueAtTime(freq, t);

      // Gentle vocal vibrato
      lfo.frequency.value = 5.4;
      lfoGain.gain.value = freq * 0.006;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.16, t + dur * 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      lfo.start(t);
      osc.stop(end + 0.03);
      lfo.stop(end + 0.03);
    }
    t += dur;
    i++;
  }
  return ctx.startRendering();
}
