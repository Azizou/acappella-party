import { describe, expect, it } from 'vitest';
import {
  alignTakeToLoop,
  getLoopDurationSeconds,
  getSecondsPerBeat,
  getTotalLoopBeats,
  isAccentBeat,
  parseTimeSignature,
  stepToBarBeat,
} from '../utils/schedulerMath';

describe('schedulerMath utilities', () => {
  it('parses time signatures properly', () => {
    expect(parseTimeSignature('4/4')).toEqual({ beatsPerBar: 4, beatUnit: 4 });
    expect(parseTimeSignature('3/4')).toEqual({ beatsPerBar: 3, beatUnit: 4 });
    expect(parseTimeSignature('6/8')).toEqual({ beatsPerBar: 6, beatUnit: 8 });
  });

  it('calculates seconds per beat and loop duration accurately', () => {
    expect(getSecondsPerBeat(120, '4/4')).toBeCloseTo(0.5, 6);
    expect(getSecondsPerBeat(120, '3/4')).toBeCloseTo(0.5, 6);
    expect(getSecondsPerBeat(120, '6/8')).toBeCloseTo(0.25, 6);

    expect(getTotalLoopBeats(4, '4/4')).toBe(16);
    expect(getTotalLoopBeats(4, '3/4')).toBe(12);
    expect(getTotalLoopBeats(2, '6/8')).toBe(12);

    expect(getLoopDurationSeconds(120, 4, '4/4')).toBeCloseTo(8.0, 6);
    expect(getLoopDurationSeconds(120, 4, '3/4')).toBeCloseTo(6.0, 6);
  });

  it('wraps beat steps into 1-indexed bar and beat coordinates', () => {
    expect(stepToBarBeat(0, '4/4', 4)).toEqual({ bar: 1, beat: 1, wrappedStep: 0 });
    expect(stepToBarBeat(5, '4/4', 4)).toEqual({ bar: 2, beat: 2, wrappedStep: 5 });
    expect(stepToBarBeat(16, '4/4', 4)).toEqual({ bar: 1, beat: 1, wrappedStep: 0 });
    expect(stepToBarBeat(7, '3/4', 4)).toEqual({ bar: 3, beat: 2, wrappedStep: 7 });
  });

  it('assigns downbeat and compound secondary accents', () => {
    expect(isAccentBeat(0, '4/4')).toBe('downbeat');
    expect(isAccentBeat(2, '4/4')).toBe('normal');
    expect(isAccentBeat(3, '6/8')).toBe('secondary');
  });

  it('aligns recorded takes using positive and negative latency compensation', () => {
    const sampleRate = 1000;
    const raw = new Float32Array(1200);
    // Impulse at sample 100 (100ms late)
    raw[100] = 0.8;

    const shifted = alignTakeToLoop(raw, sampleRate, 1.0, 100);
    expect(shifted.length).toBe(1000);
    // Impulse should now sit right at sample 0 (faded slightly by edge fade)
    expect(shifted[0]).toBe(0); // fade-in starts at 0

    // Put impulse at sample 200 and shift by 100ms so it avoids the 64-sample fade region
    const raw2 = new Float32Array(1200);
    raw2[200] = 0.9;
    const shifted2 = alignTakeToLoop(raw2, sampleRate, 1.0, 100);
    expect(shifted2[100]).toBeCloseTo(0.9, 5);

    // Negative offset pads silence at the start
    const delayed = alignTakeToLoop(raw2, sampleRate, 1.0, -50);
    expect(delayed[250]).toBeCloseTo(0.9, 5);
  });
});
