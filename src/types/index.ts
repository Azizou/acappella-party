export type VocalRole = 'Lead' | 'Harmony' | 'Bass' | 'Beatbox' | 'Tenor' | 'Alto' | 'FX';

export type TimeSignature = '4/4' | '3/4' | '6/8';

export type LoopBars = 2 | 4 | 8 | 16;

export type ScaleType = 'Major' | 'Minor' | 'Major Pentatonic' | 'Minor Pentatonic' | 'Dorian' | 'Blues';

export type NoteName =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export type AppScreen = 'lobby' | 'setup' | 'studio';

export interface TrackFxSettings {
  eqLowGain: number;   // dB (-12 to +12) at 200Hz lowshelf
  eqMidGain: number;   // dB (-12 to +12) at 1200Hz peaking
  eqHighGain: number;  // dB (-12 to +12) at 4000Hz highshelf
  compThreshold: number; // dB (-40 to 0)
  compRatio: number;     // 1 to 12
  reverbSend: number;    // 0 to 1
}

export interface TrackTakeBackup {
  pcmChannels: Float32Array[];
  sampleRate: number;
  peaks: number[];
  duration: number;
}

export interface VocalTrack {
  id: string;
  name: string;
  role: VocalRole;
  color: string;
  singerName?: string;
  mute: boolean;
  solo: boolean;
  volume: number; // 0 to 1.25
  pan: number;    // -1 to 1
  fx: TrackFxSettings;
  duration: number;
  peaks: number[];
  hasAudio: boolean;
  canUndo: boolean;
  createdAt: number;
}

export interface PartyPlayer {
  id: string;
  name: string;
  color: string;
  role: VocalRole;
  turnsCompleted: number;
}

export interface PartyPrompt {
  id: string;
  text: string;
  roleHint?: VocalRole;
  durationLabel?: string;
}

export interface SessionConfig {
  id: string;
  title: string;
  bpm: number;
  keyRoot: NoteName;
  scale: ScaleType;
  timeSignature: TimeSignature;
  loopBars: LoopBars;
  countInBars: number;
  createdAt: number;
  updatedAt: number;
}

export interface StoredSessionRecord {
  session: SessionConfig;
  tracks: Omit<VocalTrack, 'canUndo'>[];
  players: PartyPlayer[];
  trackBuffers: Record<string, { channels: Float32Array[]; sampleRate: number }>;
}

export interface PitchReading {
  frequency: number;
  noteName: NoteName;
  octave: number;
  midi: number;
  cents: number; // -50 to +50
  inScale: boolean;
  inTune: boolean; // |cents| <= 15
  clarity: number; // 0 to 1
}

export interface RoleMeta {
  role: VocalRole;
  label: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  shortCode: string;
  defaultOctave: number;
}
