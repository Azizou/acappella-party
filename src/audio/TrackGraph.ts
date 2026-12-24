import type { TrackFxSettings } from '../types';

export interface TrackNodeChain {
  input: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  panner: StereoPannerNode;
  fader: GainNode;
  reverbSend: GainNode;
  dispose: () => void;
}

/**
 * Create a per-track Web Audio vocal processing chain:
 * Source -> input -> 3-band EQ -> Compressor -> StereoPanner -> Fader -> Master
 *                                              \-> ReverbSend -> Shared Reverb Bus
 */
export function createTrackChain(
  ctx: BaseAudioContext,
  masterInput: AudioNode,
  reverbInput: AudioNode,
  fx: TrackFxSettings,
  volume: number,
  pan: number,
  effectiveMuted: boolean,
): TrackNodeChain {
  const input = ctx.createGain();

  const eqLow = ctx.createBiquadFilter();
  eqLow.type = 'lowshelf';
  eqLow.frequency.value = 200;
  eqLow.gain.value = fx.eqLowGain;

  const eqMid = ctx.createBiquadFilter();
  eqMid.type = 'peaking';
  eqMid.frequency.value = 1200;
  eqMid.Q.value = 1.1;
  eqMid.gain.value = fx.eqMidGain;

  const eqHigh = ctx.createBiquadFilter();
  eqHigh.type = 'highshelf';
  eqHigh.frequency.value = 4000;
  eqHigh.gain.value = fx.eqHighGain;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = fx.compThreshold;
  compressor.ratio.value = fx.compRatio;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.14;
  compressor.knee.value = 6;

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));

  const fader = ctx.createGain();
  fader.gain.value = effectiveMuted ? 0 : Math.max(0, Math.min(1.5, volume));

  const reverbSend = ctx.createGain();
  reverbSend.gain.value = effectiveMuted ? 0 : Math.max(0, Math.min(1, fx.reverbSend));

  input.connect(eqLow);
  eqLow.connect(eqMid);
  eqMid.connect(eqHigh);
  eqHigh.connect(compressor);
  compressor.connect(panner);
  panner.connect(fader);
  fader.connect(masterInput);

  // Post-fader-ish reverb send weighted by volume
  panner.connect(reverbSend);
  reverbSend.connect(reverbInput);

  return {
    input,
    eqLow,
    eqMid,
    eqHigh,
    compressor,
    panner,
    fader,
    reverbSend,
    dispose: () => {
      try {
        input.disconnect();
        eqLow.disconnect();
        eqMid.disconnect();
        eqHigh.disconnect();
        compressor.disconnect();
        panner.disconnect();
        fader.disconnect();
        reverbSend.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    },
  };
}

/**
 * Generate a lush procedural stereo impulse response for the shared Convolution Reverb
 * so no external audio files are required.
 */
export function createProceduralReverbImpulse(
  ctx: BaseAudioContext,
  durationSec = 1.9,
  decay = 2.6,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let seed = 1337 + ch * 7919;
    for (let i = 0; i < length; i++) {
      // Deterministic pseudo-random noise for consistent room tail
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Slight pre-delay ramp over first 12ms
      const preDelaySamples = Math.floor(sampleRate * 0.012);
      const attack = i < preDelaySamples ? i / preDelaySamples : 1;
      channelData[i] = white * env * attack * 0.55;
    }
  }
  return impulse;
}
