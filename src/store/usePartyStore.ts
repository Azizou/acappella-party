import { create } from 'zustand';
import { getRandomPrompt, PLAYER_COLORS } from '../utils/prompts';
import type { PartyPlayer, PartyPrompt, VocalRole } from '../types';

interface PartyState {
  players: PartyPlayer[];
  activePlayerIndex: number;
  roundNumber: number;
  currentPrompt: PartyPrompt;
  headphoneWarningDismissed: boolean;

  addPlayer: (name: string, role: VocalRole) => void;
  removePlayer: (id: string) => void;
  updatePlayer: (id: string, partial: Partial<PartyPlayer>) => void;
  setPlayers: (players: PartyPlayer[]) => void;
  nextSinger: () => PartyPlayer | null;
  rerollPrompt: () => void;
  dismissHeadphoneWarning: () => void;
}

const DEFAULT_PLAYERS: PartyPlayer[] = [
  { id: 'pl-1', name: 'Singer 1', color: PLAYER_COLORS[0], role: 'Beatbox', turnsCompleted: 0 },
  { id: 'pl-2', name: 'Singer 2', color: PLAYER_COLORS[1], role: 'Bass', turnsCompleted: 0 },
  { id: 'pl-3', name: 'Singer 3', color: PLAYER_COLORS[3], role: 'Harmony', turnsCompleted: 0 },
  { id: 'pl-4', name: 'Singer 4', color: PLAYER_COLORS[4], role: 'Lead', turnsCompleted: 0 },
];

export const usePartyStore = create<PartyState>((set, get) => ({
  players: DEFAULT_PLAYERS,
  activePlayerIndex: 0,
  roundNumber: 1,
  currentPrompt: getRandomPrompt(),
  headphoneWarningDismissed: (() => {
    try {
      return window.localStorage.getItem('voxjam_headphones_ack') === '1';
    } catch {
      return false;
    }
  })(),

  addPlayer: (name, role) =>
    set((s) => {
      const color = PLAYER_COLORS[s.players.length % PLAYER_COLORS.length];
      return {
        players: [
          ...s.players,
          {
            id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: name.trim() || `Singer ${s.players.length + 1}`,
            color,
            role,
            turnsCompleted: 0,
          },
        ],
      };
    }),

  removePlayer: (id) =>
    set((s) => {
      const next = s.players.filter((p) => p.id !== id);
      return {
        players: next,
        activePlayerIndex: next.length === 0 ? 0 : Math.min(s.activePlayerIndex, next.length - 1),
      };
    }),

  updatePlayer: (id, partial) =>
    set((s) => ({
      players: s.players.map((p) => (p.id === id ? { ...p, ...partial } : p)),
    })),

  setPlayers: (players) => set({ players, activePlayerIndex: 0 }),

  nextSinger: () => {
    const state = get();
    if (state.players.length === 0) return null;
    const currentIdx = state.activePlayerIndex;
    const nextIdx = (currentIdx + 1) % state.players.length;
    const wrapped = nextIdx === 0;

    set({
      players: state.players.map((p, idx) =>
        idx === currentIdx ? { ...p, turnsCompleted: p.turnsCompleted + 1 } : p,
      ),
      activePlayerIndex: nextIdx,
      roundNumber: wrapped ? state.roundNumber + 1 : state.roundNumber,
      currentPrompt: getRandomPrompt(state.currentPrompt.id),
    });
    return get().players[nextIdx];
  },

  rerollPrompt: () =>
    set((s) => ({
      currentPrompt: getRandomPrompt(s.currentPrompt.id),
    })),

  dismissHeadphoneWarning: () => {
    try {
      window.localStorage.setItem('voxjam_headphones_ack', '1');
    } catch {
      // Ignore storage errors
    }
    set({ headphoneWarningDismissed: true });
  },
}));
