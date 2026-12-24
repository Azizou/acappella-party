/**
 * Pure TypeScript 16-bit PCM WAV encoder.
 * Works in both browser and Node environments (no DOM/Web Audio dependency).
 */

export interface WavInput {
  channels: Float32Array[];
  sampleRate: number;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Clamp a floating-point sample [-1, 1] and convert to signed 16-bit integer PCM.
 */
export function floatToPcm16(sample: number): number {
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(sample) ? sample : 0));
  return clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
}

/**
 * Encode planar Float32Array channels into a standard RIFF/WAVE 16-bit PCM ArrayBuffer.
 */
export function encodeWavArrayBuffer(input: WavInput): ArrayBuffer {
  const { channels, sampleRate } = input;
  if (channels.length === 0) {
    throw new Error('Cannot encode WAV with zero channels');
  }
  const numChannels = channels.length;
  const numFrames = channels[0].length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true);  // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(byteRate), true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample = 16

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = channels[ch]?.[i] ?? 0;
      view.setInt16(offset, floatToPcm16(sample), true);
      offset += 2;
    }
  }

  return buffer;
}

/**
 * Convenience helper to encode an AudioBuffer-like object into a WAV Blob.
 */
export function encodeWavBlob(channels: Float32Array[], sampleRate: number): Blob {
  const arrayBuffer = encodeWavArrayBuffer({ channels, sampleRate });
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}
