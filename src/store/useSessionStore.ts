import { create } from 'zustand';
import type { AppScreen, LoopBars, NoteName, ScaleType, SessionConfig, TimeSignature } from '../types';

interface SessionState {
  screen: AppScreen;
  session: SessionConfig;
  isPlaying: boolean;
  isRecording: boolean;
  isCountingIn: boolean;
  countInRemaining: number;
  currentBar: number;
  currentBeat: number;
  currentStep: number;
  totalBeats: number;
  armedTrackId: string | null;
  exportModalOpen: boolean;

  setScreen: (screen: AppScreen) => void;
  updateSession: (partial: Partial<SessionConfig>) => void;
  resetSession: (partial?: Partial<SessionConfig>) => void;
  setTransport: (partial: {
    isPlaying?: boolean;
    isRecording?: boolean;
    isCountingIn?: boolean;
    countInRemaining?: number;
    currentBar?: number;
    currentBeat?: number;
    currentStep?: number;
    totalBeats?: number;
  }) => void;
  setArmedTrackId: (id: string | null) => void;
  setExportModalOpen: (open: boolean) => void;
}

export function createDefaultSession(overrides?: Partial<SessionConfig>): SessionConfig {
  const now = Date.now();
  return {
    id: `jam-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Friday Harmony Jam',
    bpm: 112,
    keyRoot: 'C' as NoteName,
    scale: 'Major' as ScaleType,
    timeSignature: '4/4' as TimeSignature,
    loopBars: 4 as LoopBars,
    countInBars: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export const useSessionStore = create<SessionState>((set) => ({
  screen: 'lobby',
  session: createDefaultSession(),
  isPlaying: false,
  isRecording: false,
  isCountingIn: false,
  countInRemaining: 0,
  currentBar: 1,
  currentBeat: 1,
  currentStep: 0,
  totalBeats: 16,
  armedTrackId: null,
  exportModalOpen: false,

  setScreen: (screen) => set({ screen }),
  updateSession: (partial) =>
    set((s) => ({
      session: { ...s.session, ...partial, updatedAt: Date.now() },
    })),
  resetSession: (partial) =>
    set({
      session: createDefaultSession(partial),
      isPlaying: false,
      isRecording: false,
      isCountingIn: false,
      countInRemaining: 0,
      currentBar: 1,
      currentBeat: 1,
      currentStep: 0,
      armedTrackId: null,
    }),
  setTransport: (partial) => set((s) => ({ ...s, ...partial })),
  setArmedTrackId: (armedTrackId) => set({ armedTrackId }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
}));
