import type { PartyPrompt, RoleMeta, VocalRole } from '../types';

export const VOCAL_ROLES: Record<VocalRole, RoleMeta> = {
  Lead: {
    role: 'Lead',
    label: 'Lead Vocal',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/35',
    shortCode: 'LD',
    defaultOctave: 4,
  },
  Harmony: {
    role: 'Harmony',
    label: 'Harmony',
    color: '#38bdf8',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-500/35',
    shortCode: 'HM',
    defaultOctave: 4,
  },
  Bass: {
    role: 'Bass',
    label: 'Vocal Bass',
    color: '#06b6d4',
    bgClass: 'bg-cyan-500/15',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-500/35',
    shortCode: 'BS',
    defaultOctave: 2,
  },
  Beatbox: {
    role: 'Beatbox',
    label: 'Beatbox',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/35',
    shortCode: 'BX',
    defaultOctave: 3,
  },
  Tenor: {
    role: 'Tenor',
    label: 'Tenor',
    color: '#fb923c',
    bgClass: 'bg-orange-500/15',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-500/35',
    shortCode: 'TN',
    defaultOctave: 3,
  },
  Alto: {
    role: 'Alto',
    label: 'Alto',
    color: '#eab308',
    bgClass: 'bg-yellow-500/15',
    textClass: 'text-yellow-300',
    borderClass: 'border-yellow-500/35',
    shortCode: 'AL',
    defaultOctave: 4,
  },
  FX: {
    role: 'FX',
    label: 'Wildcard FX',
    color: '#fb7185',
    bgClass: 'bg-rose-500/15',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-500/35',
    shortCode: 'FX',
    defaultOctave: 4,
  },
};

export const ROLE_LIST: VocalRole[] = ['Lead', 'Harmony', 'Bass', 'Beatbox', 'Tenor', 'Alto', 'FX'];

export const PARTY_PROMPTS: PartyPrompt[] = [
  { id: 'p1', text: 'Sing a 4-bar bassline using only "boom" and "dum".', roleHint: 'Bass' },
  { id: 'p2', text: 'Add a whisper harmony only on beats 2 and 4.', roleHint: 'Harmony' },
  { id: 'p3', text: 'One-take dramatic chorus — give it full stage energy!', roleHint: 'Lead' },
  { id: 'p4', text: 'Lay down a crisp kick-hat-snare pocket with "boots & cats".', roleHint: 'Beatbox' },
  { id: 'p5', text: 'Hold a dreamy "ooh" chord pad using the root note.', roleHint: 'Harmony' },
  { id: 'p6', text: 'Drop three rhythmic finger-snaps or mouth-pops as accents.', roleHint: 'FX' },
  { id: 'p7', text: 'Call-and-response riff: sing a melody that leaves space for an echo.', roleHint: 'Lead' },
  { id: 'p8', text: 'Hum a low octave drone that anchors the chord progression.', roleHint: 'Bass' },
  { id: 'p9', text: 'Add a falsetto "ah-ah-ah" shimmer on the last two bars.', roleHint: 'Tenor' },
  { id: 'p10', text: 'Double the main groove a third higher for instant richness.', roleHint: 'Alto' },
  { id: 'p11', text: 'Create a reverse-swell sound effect using "shhh-WHOOP".', roleHint: 'FX' },
  { id: 'p12', text: 'Sing staccato "da-da-da" rhythmic stabs on the offbeats.', roleHint: 'Harmony' },
  { id: 'p13', text: 'Give us your best vocal horn section stab on every downbeat.', roleHint: 'Tenor' },
  { id: 'p14', text: 'Add a subtle shaker groove using "tss-ka-tss-tss".', roleHint: 'Beatbox' },
];

export function getRandomPrompt(excludeId?: string): PartyPrompt {
  const pool = excludeId ? PARTY_PROMPTS.filter((p) => p.id !== excludeId) : PARTY_PROMPTS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

export const PLAYER_COLORS = [
  '#f59e0b',
  '#06b6d4',
  '#10b981',
  '#38bdf8',
  '#fb7185',
  '#fb923c',
  '#eab308',
];
