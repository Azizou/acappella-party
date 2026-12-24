import { create } from 'zustand';
import { VOCAL_ROLES } from '../utils/prompts';
import { extractPeaks } from '../utils/waveform';
import type { TrackFxSettings, TrackTakeBackup, VocalRole, VocalTrack } from '../types';

/**
 * AudioBuffers and raw PCM undo backups live outside Zustand's JSON-friendly state
 * to avoid unnecessary React re-renders and keep memory disposal explicit.
 */
export const trackAudioBuffers = new Map<string, AudioBuffer>();
export const trackPcmChannels = new Map<string, { channels: Float32Array[]; sampleRate: number }>();
const trackUndoStacks = new Map<string, TrackTakeBackup[]>();

export const DEFAULT_FX: TrackFxSettings = {
  eqLowGain: 0,
  eqMidGain: 1,
  eqHighGain: 1.5,
  compThreshold: -18,
  compRatio: 3.5,
  reverbSend: 0.25,
};

interface TracksState {
  tracks: VocalTrack[];
  selectedFxTrackId: string | null;

  setTracks: (tracks: VocalTrack[]) => void;
  addTrack: (role: VocalRole, name?: string, singerName?: string) => VocalTrack;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, partial: Partial<VocalTrack>) => void;
  updateTrackFx: (id: string, partial: Partial<TrackFxSettings>) => void;
  toggleMute: (id: string) => void;
  toggleSolo: (id: string) => void;
  commitTake: (
    trackId: string,
    buffer: AudioBuffer,
    channels: Float32Array[],
    sampleRate: number,
    singerName?: string,
  ) => void;
  undoLastTake: (trackId: string, restoreBuffer: (channels: Float32Array[], sampleRate: number) => Promise<AudioBuffer>) => Promise<void>;
  clearTrackAudio: (trackId: string) => void;
  setSelectedFxTrackId: (id: string | null) => void;
  clearAllAudioResources: () => void;
}

export const useTracksStore = create<TracksState>((set, get) => ({
  tracks: [],
  selectedFxTrackId: null,

  setTracks: (tracks) => set({ tracks }),

  addTrack: (role, name, singerName) => {
    const meta = VOCAL_ROLES[role];
    const existingCount = get().tracks.filter((t) => t.role === role).length;
    const id = `trk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newTrack: VocalTrack = {
      id,
      name: name ?? (existingCount > 0 ? `${meta.label} ${existingCount + 1}` : meta.label),
      role,
      color: meta.color,
      singerName,
      mute: false,
      solo: false,
      volume: role === 'Bass' ? 0.85 : role === 'Beatbox' ? 0.88 : 0.8,
      pan: 0,
      fx: {
        ...DEFAULT_FX,
        reverbSend: role === 'Beatbox' ? 0.08 : role === 'Bass' ? 0.12 : role === 'Harmony' ? 0.42 : 0.25,
      },
      duration: 0,
      peaks: [],
      hasAudio: false,
      canUndo: false,
      createdAt: Date.now(),
    };
    set((s) => ({ tracks: [...s.tracks, newTrack] }));
    return newTrack;
  },

  removeTrack: (id) => {
    trackAudioBuffers.delete(id);
    trackPcmChannels.delete(id);
    trackUndoStacks.delete(id);
    set((s) => ({
      tracks: s.tracks.filter((t) => t.id !== id),
      selectedFxTrackId: s.selectedFxTrackId === id ? null : s.selectedFxTrackId,
    }));
  },

  updateTrack: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...partial } : t)),
    })),

  updateTrackFx: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, fx: { ...t.fx, ...partial } } : t)),
    })),

  toggleMute: (id) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, mute: !t.mute } : t)),
    })),

  toggleSolo: (id) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, solo: !t.solo } : t)),
    })),

  commitTake: (trackId, buffer, channels, sampleRate, singerName) => {
    // Save previous take to undo stack
    const prevPcm = trackPcmChannels.get(trackId);
    const prevTrack = get().tracks.find((t) => t.id === trackId);
    if (prevPcm && prevTrack?.hasAudio) {
      const stack = trackUndoStacks.get(trackId) ?? [];
      stack.push({
        pcmChannels: prevPcm.channels,
        sampleRate: prevPcm.sampleRate,
        peaks: prevTrack.peaks,
        duration: prevTrack.duration,
      });
      if (stack.length > 3) stack.shift();
      trackUndoStacks.set(trackId, stack);
    }

    trackAudioBuffers.set(trackId, buffer);
    trackPcmChannels.set(trackId, { channels, sampleRate });

    const peaks = extractPeaks(channels, 110);
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              hasAudio: true,
              duration: buffer.duration,
              peaks,
              singerName: singerName ?? t.singerName,
              canUndo: (trackUndoStacks.get(trackId)?.length ?? 0) > 0,
            }
          : t,
      ),
    }));
  },

  undoLastTake: async (trackId, restoreBuffer) => {
    const stack = trackUndoStacks.get(trackId);
    if (!stack || stack.length === 0) return;
    const backup = stack.pop()!;
    const buffer = await restoreBuffer(backup.pcmChannels, backup.sampleRate);
    trackAudioBuffers.set(trackId, buffer);
    trackPcmChannels.set(trackId, {
      channels: backup.pcmChannels,
      sampleRate: backup.sampleRate,
    });
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              hasAudio: true,
              duration: backup.duration,
              peaks: backup.peaks,
              canUndo: stack.length > 0,
            }
          : t,
      ),
    }));
  },

  clearTrackAudio: (trackId) => {
    trackAudioBuffers.delete(trackId);
    trackPcmChannels.delete(trackId);
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId ? { ...t, hasAudio: false, duration: 0, peaks: [] } : t,
      ),
    }));
  },

  setSelectedFxTrackId: (selectedFxTrackId) => set({ selectedFxTrackId }),

  clearAllAudioResources: () => {
    trackAudioBuffers.clear();
    trackPcmChannels.clear();
    trackUndoStacks.clear();
    set({ tracks: [], selectedFxTrackId: null });
  },
}));
