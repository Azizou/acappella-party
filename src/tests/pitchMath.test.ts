import { describe, expect, it } from 'vitest';
import {
  analyzePitch,
  frequencyToCentsOffset,
  frequencyToMidi,
  getScaleNoteNames,
  getTriadFrequencies,
  isMidiInScale,
  midiToFrequency,
  midiToNoteInfo,
  noteToFrequency,
  noteToMidi,
} from '../utils/pitchMath';

describe('pitchMath utilities', () => {
  it('maps A4 (440 Hz) to MIDI 69 and back accurately', () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(midiToFrequency(69)).toBeCloseTo(440, 6);
    expect(noteToMidi('A', 4)).toBe(69);
    expect(noteToFrequency('C', 4)).toBeCloseTo(261.6256, 3);
  });

  it('throws on non-positive or non-finite frequency', () => {
    expect(() => frequencyToMidi(0)).toThrow(RangeError);
    expect(() => frequencyToMidi(-220)).toThrow(RangeError);
    expect(() => frequencyToMidi(Number.NaN)).toThrow(RangeError);
  });

  it('converts MIDI numbers to note names and octaves', () => {
    expect(midiToNoteInfo(60)).toEqual({ noteName: 'C', octave: 4, pitchClass: 0 });
    expect(midiToNoteInfo(61)).toEqual({ noteName: 'C#', octave: 4, pitchClass: 1 });
    expect(midiToNoteInfo(69)).toEqual({ noteName: 'A', octave: 4, pitchClass: 9 });
    expect(midiToNoteInfo(48)).toEqual({ noteName: 'C', octave: 3, pitchClass: 0 });
  });

  it('computes cents offset accurately for sharp, flat, and in-tune tones', () => {
    expect(frequencyToCentsOffset(440)).toBeCloseTo(0, 2);
    // +20 cents above A4
    const sharp = 440 * Math.pow(2, 20 / 1200);
    expect(frequencyToCentsOffset(sharp)).toBeCloseTo(20, 1);
    // -25 cents below A4
    const flat = 440 * Math.pow(2, -25 / 1200);
    expect(frequencyToCentsOffset(flat)).toBeCloseTo(-25, 1);
  });

  it('identifies scale notes and membership correctly', () => {
    expect(getScaleNoteNames('C', 'Major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(getScaleNoteNames('A', 'Minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(getScaleNoteNames('C', 'Major Pentatonic')).toEqual(['C', 'D', 'E', 'G', 'A']);

    expect(isMidiInScale(noteToMidi('E', 4), 'C', 'Major')).toBe(true);
    expect(isMidiInScale(noteToMidi('F#', 4), 'C', 'Major')).toBe(false);
    expect(isMidiInScale(noteToMidi('C', 4), 'A', 'Minor')).toBe(true);
  });

  it('generates triad chord frequencies for Major and Minor keys', () => {
    const cMaj = getTriadFrequencies('C', 'Major', 4);
    expect(cMaj).toHaveLength(3);
    expect(cMaj[0]).toBeCloseTo(noteToFrequency('C', 4), 4);
    expect(cMaj[1]).toBeCloseTo(noteToFrequency('E', 4), 4);
    expect(cMaj[2]).toBeCloseTo(noteToFrequency('G', 4), 4);

    const aMin = getTriadFrequencies('A', 'Minor', 4);
    expect(aMin[1]).toBeCloseTo(noteToFrequency('C', 5), 4);
  });

  it('analyzes a full PitchReading with inScale and inTune flags', () => {
    const reading = analyzePitch(441.5, 0.92, 'C', 'Major');
    expect(reading).not.toBeNull();
    expect(reading?.noteName).toBe('A');
    expect(reading?.octave).toBe(4);
    expect(reading?.inScale).toBe(true);
    expect(reading?.inTune).toBe(true);
    expect(reading?.cents).toBeGreaterThan(0);

    const outside = analyzePitch(noteToFrequency('C#', 4), 0.9, 'C', 'Major');
    expect(outside?.inScale).toBe(false);
  });
});
