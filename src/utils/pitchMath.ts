import type { NoteName, PitchReading, ScaleType } from '../types';

export const NOTE_NAMES: readonly NoteName[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export const SCALE_INTERVALS: Record<ScaleType, readonly number[]> = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  'Major Pentatonic': [0, 2, 4, 7, 9],
  'Minor Pentatonic': [0, 3, 5, 7, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Blues: [0, 3, 5, 6, 7, 10],
};

/**
 * Convert a frequency in Hz to a continuous MIDI note number (A4 = 440Hz = 69).
 */
export function frequencyToMidi(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new RangeError('Frequency must be a positive finite number');
  }
  return 69 + 12 * Math.log2(frequency / 440);
}

/**
 * Convert a MIDI note number to frequency in Hz (A4 = 69 = 440Hz).
 */
export function midiToFrequency(midi: number): number {
  if (!Number.isFinite(midi)) {
    throw new RangeError('MIDI note must be a finite number');
  }
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Convert a MIDI note number to note name and octave (e.g., 60 -> { noteName: 'C', octave: 4 }).
 */
export function midiToNoteInfo(midi: number): { noteName: NoteName; octave: number; pitchClass: number } {
  const rounded = Math.round(midi);
  const pitchClass = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return {
    noteName: NOTE_NAMES[pitchClass],
    octave,
    pitchClass,
  };
}

/**
 * Convert a note name and octave to MIDI note number.
 */
export function noteToMidi(noteName: NoteName, octave: number): number {
  const pitchClass = NOTE_NAMES.indexOf(noteName);
  return (octave + 1) * 12 + pitchClass;
}

/**
 * Convert a note name and octave to frequency in Hz.
 */
export function noteToFrequency(noteName: NoteName, octave: number): number {
  return midiToFrequency(noteToMidi(noteName, octave));
}

/**
 * Compute cents offset between a frequency and its nearest equal-temperament semitone.
 * Result is clamped to [-50, 50].
 */
export function frequencyToCentsOffset(frequency: number): number {
  const midi = frequencyToMidi(frequency);
  const nearest = Math.round(midi);
  const cents = (midi - nearest) * 100;
  return Math.max(-50, Math.min(50, Math.round(cents * 10) / 10));
}

/**
 * Return the set of pitch classes (0-11) belonging to the given key root and scale.
 */
export function getScalePitchClasses(keyRoot: NoteName, scale: ScaleType): number[] {
  const rootIndex = NOTE_NAMES.indexOf(keyRoot);
  return SCALE_INTERVALS[scale].map((interval) => (rootIndex + interval) % 12);
}

/**
 * Return note names in the selected key and scale.
 */
export function getScaleNoteNames(keyRoot: NoteName, scale: ScaleType): NoteName[] {
  return getScalePitchClasses(keyRoot, scale).map((pc) => NOTE_NAMES[pc]);
}

/**
 * Check whether a MIDI note number belongs to the given key and scale.
 */
export function isMidiInScale(midi: number, keyRoot: NoteName, scale: ScaleType): boolean {
  const rounded = Math.round(midi);
  const pitchClass = ((rounded % 12) + 12) % 12;
  return getScalePitchClasses(keyRoot, scale).includes(pitchClass);
}

/**
 * Build a triad (root, 3rd, 5th) frequency list for the reference chord generator.
 */
export function getTriadFrequencies(keyRoot: NoteName, scale: ScaleType, octave = 4): number[] {
  const rootMidi = noteToMidi(keyRoot, octave);
  const intervals = SCALE_INTERVALS[scale];
  // Minor-ish scales use minor 3rd (3), major-ish use major 3rd (4)
  const third = intervals.includes(3) && !intervals.includes(4) ? 3 : 4;
  const fifth = 7;
  return [
    midiToFrequency(rootMidi),
    midiToFrequency(rootMidi + third),
    midiToFrequency(rootMidi + fifth),
  ];
}

/**
 * Analyze a raw detected frequency into a structured PitchReading.
 */
export function analyzePitch(
  frequency: number,
  clarity: number,
  keyRoot: NoteName,
  scale: ScaleType,
): PitchReading | null {
  if (!Number.isFinite(frequency) || frequency < 55 || frequency > 1400) {
    return null;
  }
  const midiFloat = frequencyToMidi(frequency);
  const midi = Math.round(midiFloat);
  const { noteName, octave } = midiToNoteInfo(midi);
  const cents = Math.round((midiFloat - midi) * 1000) / 10;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  return {
    frequency,
    noteName,
    octave,
    midi,
    cents: clampedCents,
    inScale: isMidiInScale(midi, keyRoot, scale),
    inTune: Math.abs(clampedCents) <= 15,
    clarity,
  };
}
