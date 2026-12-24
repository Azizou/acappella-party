import { describe, expect, it } from 'vitest';
import { encodeWavArrayBuffer, floatToPcm16 } from '../utils/wavEncoder';

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

describe('wavEncoder', () => {
  it('clamps and converts float samples to signed 16-bit PCM', () => {
    expect(floatToPcm16(0)).toBe(0);
    expect(floatToPcm16(1)).toBe(32767);
    expect(floatToPcm16(-1)).toBe(-32768);
    expect(floatToPcm16(2.5)).toBe(32767);
    expect(floatToPcm16(-3.1)).toBe(-32768);
    expect(floatToPcm16(Number.NaN)).toBe(0);
  });

  it('writes a valid RIFF/WAVE PCM header for stereo audio', () => {
    const sampleRate = 44100;
    const frames = 100;
    const left = new Float32Array(frames).fill(0.5);
    const right = new Float32Array(frames).fill(-0.5);

    const buffer = encodeWavArrayBuffer({ channels: [left, right], sampleRate });
    const view = new DataView(buffer);

    const expectedDataSize = frames * 2 * 2; // stereo * 16-bit (2 bytes)
    expect(buffer.byteLength).toBe(44 + expectedDataSize);
    expect(readAscii(view, 0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + expectedDataSize);
    expect(readAscii(view, 8, 4)).toBe('WAVE');
    expect(readAscii(view, 12, 4)).toBe('fmt ');
    expect(view.getUint32(16, true)).toBe(16); // PCM chunk size
    expect(view.getUint16(20, true)).toBe(1);  // PCM format
    expect(view.getUint16(22, true)).toBe(2);  // stereo channels
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint32(28, true)).toBe(sampleRate * 4); // byteRate
    expect(view.getUint16(32, true)).toBe(4);  // blockAlign
    expect(view.getUint16(34, true)).toBe(16); // bitsPerSample
    expect(readAscii(view, 36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(expectedDataSize);

    // Check interleaved sample bytes
    const sample0L = view.getInt16(44, true);
    const sample0R = view.getInt16(46, true);
    expect(sample0L).toBe(Math.round(0.5 * 0x7fff));
    expect(sample0R).toBe(Math.round(-0.5 * 0x8000));
  });

  it('throws when given zero channels', () => {
    expect(() => encodeWavArrayBuffer({ channels: [], sampleRate: 44100 })).toThrow();
  });
});
