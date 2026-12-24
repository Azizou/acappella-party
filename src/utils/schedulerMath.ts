import type { LoopBars, TimeSignature } from '../types';

/**
 * Parse a time signature into beats per bar and beat unit denominator.
 */
export function parseTimeSignature(timeSignature: TimeSignature): {
  beatsPerBar: number;
  beatUnit: number;
} {
  const [num, den] = timeSignature.split('/').map(Number);
  return {
    beatsPerBar: num || 4,
    beatUnit: den || 4,
  };
}

/**
 * Duration of a single beat in seconds.
 * In 6/8 we treat each eighth note pulse as one step beat at the compound tempo feel.
 */
export function getSecondsPerBeat(bpm: number, timeSignature: TimeSignature): number {
  const safeBpm = Math.max(40, Math.min(240, bpm));
  const { beatUnit } = parseTimeSignature(timeSignature);
  const quarterSeconds = 60 / safeBpm;
  if (beatUnit === 8) {
    // Eighth-note pulse in 6/8
    return quarterSeconds / 2;
  }
  return quarterSeconds;
}

/**
 * Total number of beats in the configured loop.
 */
export function getTotalLoopBeats(loopBars: LoopBars | number, timeSignature: TimeSignature): number {
  const { beatsPerBar } = parseTimeSignature(timeSignature);
  return beatsPerBar * loopBars;
}

/**
 * Total loop duration in seconds.
 */
export function getLoopDurationSeconds(
  bpm: number,
  loopBars: LoopBars | number,
  timeSignature: TimeSignature,
): number {
  return getSecondsPerBeat(bpm, timeSignature) * getTotalLoopBeats(loopBars, timeSignature);
}

/**
 * Convert a linear beat step index into 1-indexed bar and beat numbers.
 */
export function stepToBarBeat(
  stepIndex: number,
  timeSignature: TimeSignature,
  loopBars: number,
): { bar: number; beat: number; wrappedStep: number } {
  const { beatsPerBar } = parseTimeSignature(timeSignature);
  const totalBeats = beatsPerBar * loopBars;
  const wrappedStep = ((stepIndex % totalBeats) + totalBeats) % totalBeats;
  return {
    bar: Math.floor(wrappedStep / beatsPerBar) + 1,
    beat: (wrappedStep % beatsPerBar) + 1,
    wrappedStep,
  };
}

/**
 * Determine whether a beat index within a bar should receive a downbeat or compound accent.
 */
export function isAccentBeat(beatInBarZeroIndexed: number, timeSignature: TimeSignature): 'downbeat' | 'secondary' | 'normal' {
  if (beatInBarZeroIndexed === 0) return 'downbeat';
  if (timeSignature === '6/8' && beatInBarZeroIndexed === 3) return 'secondary';
  return 'normal';
}

/**
 * Apply latency compensation shift (in milliseconds) to a recorded mono PCM take
 * so it aligns cleanly with the loop start boundary and exact loop sample length.
 *
 * Positive latencyOffsetMs means the recorded audio arrived late relative to the
 * playback clock, so we trim the leading samples and shift audio earlier.
 */
export function alignTakeToLoop(
  rawSamples: Float32Array,
  sampleRate: number,
  targetLoopDurationSec: number,
  latencyOffsetMs: number,
): Float32Array {
  const targetLength = Math.max(1, Math.round(targetLoopDurationSec * sampleRate));
  const aligned = new Float32Array(targetLength);
  const shiftSamples = Math.round((latencyOffsetMs / 1000) * sampleRate);

  if (shiftSamples >= 0) {
    // Shift earlier by skipping leading samples
    const copyLen = Math.min(targetLength, Math.max(0, rawSamples.length - shiftSamples));
    if (copyLen > 0) {
      aligned.set(rawSamples.subarray(shiftSamples, shiftSamples + copyLen), 0);
    }
  } else {
    // Shift later by padding leading silence
    const pad = Math.min(targetLength, Math.abs(shiftSamples));
    const copyLen = Math.min(targetLength - pad, rawSamples.length);
    if (copyLen > 0) {
      aligned.set(rawSamples.subarray(0, copyLen), pad);
    }
  }

  // Gentle 64-sample fade-in/out to prevent loop seam clicks
  const fadeSamples = Math.min(64, Math.floor(targetLength / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const gain = i / fadeSamples;
    aligned[i] *= gain;
    aligned[targetLength - 1 - i] *= gain;
  }

  return aligned;
}
