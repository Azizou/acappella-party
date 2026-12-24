/**
 * Clap-test latency calibration utility.
 * Plays 4 metronome ticks and detects the sharp transient peak of each clap
 * in the recorded microphone signal to estimate round-trip audio latency in ms.
 */
export function estimateLatencyFromClaps(
  recordedSamples: Float32Array,
  sampleRate: number,
  expectedTickTimesSec: number[],
): number | null {
  if (recordedSamples.length === 0 || expectedTickTimesSec.length === 0) return null;

  const searchWindowSec = 0.28; // Look up to 280ms after each expected tick
  const offsetsMs: number[] = [];

  for (const tickSec of expectedTickTimesSec) {
    const startIdx = Math.max(0, Math.floor((tickSec - 0.01) * sampleRate));
    const endIdx = Math.min(recordedSamples.length, Math.floor((tickSec + searchWindowSec) * sampleRate));
    if (endIdx <= startIdx) continue;

    let maxAmp = 0;
    let peakIdx = -1;
    for (let i = startIdx; i < endIdx; i++) {
      const a = Math.abs(recordedSamples[i]);
      if (a > maxAmp) {
        maxAmp = a;
        peakIdx = i;
      }
    }

    // Require clear transient above noise floor
    if (peakIdx >= 0 && maxAmp > 0.08) {
      const detectedSec = peakIdx / sampleRate;
      const offsetMs = (detectedSec - tickSec) * 1000;
      if (offsetMs >= 0 && offsetMs <= 260) {
        offsetsMs.push(offsetMs);
      }
    }
  }

  if (offsetsMs.length === 0) return null;
  // Median rejects outlier early/late claps
  offsetsMs.sort((a, b) => a - b);
  const mid = Math.floor(offsetsMs.length / 2);
  const median =
    offsetsMs.length % 2 === 0 ? (offsetsMs[mid - 1] + offsetsMs[mid]) / 2 : offsetsMs[mid];
  return Math.round(median);
}
