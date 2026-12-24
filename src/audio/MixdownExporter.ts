import { createProceduralReverbImpulse, createTrackChain } from './TrackGraph';
import { encodeWavBlob } from '../utils/wavEncoder';
import { extractPeaks } from '../utils/waveform';
import type { VocalTrack } from '../types';

export interface MixdownResult {
  blob: Blob;
  url: string;
  duration: number;
  peaks: number[];
  sampleRate: number;
}

/**
 * Render the layered vocal arrangement offline using OfflineAudioContext,
 * applying per-track EQ, compression, pan, reverb send, and master brick-wall limiter.
 */
export async function renderMixdownToWav(
  tracks: VocalTrack[],
  buffers: Map<string, AudioBuffer>,
  loopDurationSec: number,
  masterVolume: number,
  sampleRate = 44100,
): Promise<MixdownResult> {
  const activeTracks = tracks.filter((t) => t.hasAudio && buffers.has(t.id));
  const anySolo = activeTracks.some((t) => t.solo);
  const renderDuration = Math.max(1, loopDurationSec + 0.6); // Slight reverb tail
  const totalFrames = Math.ceil(renderDuration * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  // Master bus with brick-wall limiter
  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = Math.max(0, Math.min(1.2, masterVolume));

  const limiter = offlineCtx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;

  // Shared procedural convolution reverb bus
  const reverbInput = offlineCtx.createGain();
  const convolver = offlineCtx.createConvolver();
  convolver.buffer = createProceduralReverbImpulse(offlineCtx, 1.8, 2.5);
  const reverbWet = offlineCtx.createGain();
  reverbWet.gain.value = 0.36;

  reverbInput.connect(convolver);
  convolver.connect(reverbWet);
  reverbWet.connect(masterGain);

  masterGain.connect(limiter);
  limiter.connect(offlineCtx.destination);

  for (const track of activeTracks) {
    const buffer = buffers.get(track.id);
    if (!buffer) continue;
    const isEffectivelyMuted = anySolo ? !track.solo : track.mute;
    const chain = createTrackChain(
      offlineCtx,
      masterGain,
      reverbInput,
      track.fx,
      track.volume,
      track.pan,
      isEffectivelyMuted,
    );

    const src = offlineCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(chain.input);
    src.start(0);
    src.stop(Math.min(renderDuration, buffer.duration));
  }

  const rendered = await offlineCtx.startRendering();
  const left = rendered.getChannelData(0);
  const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;

  // Trim tail slightly to loop length + gentle fade out on final 80ms
  const outFrames = Math.min(rendered.length, Math.ceil(loopDurationSec * sampleRate));
  const outL = new Float32Array(outFrames);
  const outR = new Float32Array(outFrames);
  outL.set(left.subarray(0, outFrames));
  outR.set(right.subarray(0, outFrames));

  const fade = Math.min(Math.floor(sampleRate * 0.05), outFrames);
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    outL[outFrames - 1 - i] *= g;
    outR[outFrames - 1 - i] *= g;
  }

  const blob = encodeWavBlob([outL, outR], sampleRate);
  const url = URL.createObjectURL(blob);
  const peaks = extractPeaks([outL, outR], 160);

  return {
    blob,
    url,
    duration: outFrames / sampleRate,
    peaks,
    sampleRate,
  };
}
