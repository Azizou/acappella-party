import { analyzePitch } from '../utils/pitchMath';
import type { NoteName, PitchReading, ScaleType } from '../types';

/**
 * Real-time monophonic pitch detector using a lightweight YIN-inspired
 * difference function with parabolic interpolation for smooth cents accuracy.
 */
export class PitchDetector {
  private readonly minFreq = 65;   // C2
  private readonly maxFreq = 1100; // C#6
  private readonly yinThreshold = 0.16;

  /**
   * Detect pitch from a Float32Array time-domain buffer.
   * Returns null if signal is too quiet or unpitched (e.g., beatbox hi-hat).
   */
  public detect(
    buffer: Float32Array,
    sampleRate: number,
    keyRoot: NoteName,
    scale: ScaleType,
  ): PitchReading | null {
    // 1. RMS gate to ignore room noise
    let sumSq = 0;
    for (let i = 0; i < buffer.length; i++) {
      sumSq += buffer[i] * buffer[i];
    }
    const rms = Math.sqrt(sumSq / buffer.length);
    if (rms < 0.015) return null;

    const minLag = Math.max(2, Math.floor(sampleRate / this.maxFreq));
    const maxLag = Math.min(Math.floor(buffer.length / 2), Math.floor(sampleRate / this.minFreq));
    if (maxLag <= minLag) return null;

    const diffLen = maxLag + 1;
    const yin = new Float32Array(diffLen);
    yin[0] = 1;

    let runningSum = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      const limit = buffer.length - tau;
      for (let i = 0; i < limit; i++) {
        const delta = buffer[i] - buffer[i + tau];
        sum += delta * delta;
      }
      runningSum += sum;
      yin[tau] = runningSum > 0 ? (sum * tau) / runningSum : 1;
    }

    // 2. Absolute threshold search
    let bestTau = -1;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (yin[tau] < this.yinThreshold) {
        while (tau + 1 < maxLag && yin[tau + 1] < yin[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    // Fallback to global minimum if clarity is decent
    if (bestTau === -1) {
      let minVal = Infinity;
      for (let tau = minLag; tau < maxLag; tau++) {
        if (yin[tau] < minVal) {
          minVal = yin[tau];
          bestTau = tau;
        }
      }
      if (minVal > 0.32) return null;
    }

    // 3. Parabolic interpolation around bestTau
    let betterTau = bestTau;
    if (bestTau > 0 && bestTau < maxLag) {
      const s0 = yin[bestTau - 1];
      const s1 = yin[bestTau];
      const s2 = yin[bestTau + 1];
      const denom = 2 * s1 - s2 - s0;
      if (Math.abs(denom) > 1e-6) {
        betterTau = bestTau + (s2 - s0) / (2 * denom);
      }
    }

    const frequency = sampleRate / betterTau;
    const clarity = Math.max(0, Math.min(1, 1 - yin[bestTau]));
    return analyzePitch(frequency, clarity, keyRoot, scale);
  }
}
