/**
 * Extract normalized peak amplitude buckets [0..1] from PCM channel data for
 * fast canvas waveform rendering on track lanes and the export preview.
 */
export function extractPeaks(channels: Float32Array[], bucketCount = 120): number[] {
  if (channels.length === 0 || channels[0].length === 0) {
    return new Array<number>(bucketCount).fill(0);
  }
  const primary = channels[0];
  const length = primary.length;
  const blockSize = Math.max(1, Math.floor(length / bucketCount));
  const peaks = new Array<number>(bucketCount).fill(0);

  let maxPeak = 0.001;
  for (let i = 0; i < bucketCount; i++) {
    const start = i * blockSize;
    const end = Math.min(length, start + blockSize);
    let localMax = 0;
    for (let j = start; j < end; j++) {
      let val = Math.abs(primary[j]);
      if (channels.length > 1 && channels[1]) {
        val = Math.max(val, Math.abs(channels[1][j]));
      }
      if (val > localMax) localMax = val;
    }
    peaks[i] = localMax;
    if (localMax > maxPeak) maxPeak = localMax;
  }

  // Soft-normalize while preserving very quiet takes visibly
  const norm = Math.max(maxPeak, 0.25);
  return peaks.map((p) => Math.min(1, p / norm));
}

/**
 * Format seconds as mm:ss.
 */
export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
