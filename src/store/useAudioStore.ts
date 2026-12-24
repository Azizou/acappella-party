import { create } from 'zustand';

interface AudioEngineState {
  contextStatus: AudioContextState | 'uninitialized';
  sampleRate: number;
  latencyOffsetMs: number;
  masterVolume: number;
  metronomeEnabled: boolean;
  monitoringEnabled: boolean;
  noisyEnvironmentMode: boolean;
  micReady: boolean;
  micError: string | null;
  captureMode: 'worklet' | 'mediarecorder';

  setContextStatus: (status: AudioContextState | 'uninitialized', sampleRate?: number) => void;
  setLatencyOffsetMs: (ms: number) => void;
  setMasterVolume: (vol: number) => void;
  setMetronomeEnabled: (enabled: boolean) => void;
  setMonitoringEnabled: (enabled: boolean) => void;
  setNoisyEnvironmentMode: (enabled: boolean) => void;
  setMicStatus: (ready: boolean, error?: string | null, mode?: 'worklet' | 'mediarecorder') => void;
}

const savedLatency = (() => {
  try {
    const raw = window.localStorage.getItem('voxjam_latency_ms');
    return raw ? Number(raw) || 0 : 45;
  } catch {
    return 45;
  }
})();

export const useAudioStore = create<AudioEngineState>((set) => ({
  contextStatus: 'uninitialized',
  sampleRate: 44100,
  latencyOffsetMs: savedLatency,
  masterVolume: 0.9,
  metronomeEnabled: true,
  monitoringEnabled: false,
  noisyEnvironmentMode: false,
  micReady: false,
  micError: null,
  captureMode: 'worklet',

  setContextStatus: (contextStatus, sampleRate) =>
    set((s) => ({ contextStatus, sampleRate: sampleRate ?? s.sampleRate })),
  setLatencyOffsetMs: (latencyOffsetMs) => {
    const clamped = Math.max(-100, Math.min(300, Math.round(latencyOffsetMs)));
    try {
      window.localStorage.setItem('voxjam_latency_ms', String(clamped));
    } catch {
      // Ignore storage errors
    }
    set({ latencyOffsetMs: clamped });
  },
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(1.2, masterVolume)) }),
  setMetronomeEnabled: (metronomeEnabled) => set({ metronomeEnabled }),
  setMonitoringEnabled: (monitoringEnabled) => set({ monitoringEnabled }),
  setNoisyEnvironmentMode: (noisyEnvironmentMode) => set({ noisyEnvironmentMode }),
  setMicStatus: (micReady, micError = null, captureMode) =>
    set((s) => ({ micReady, micError, captureMode: captureMode ?? s.captureMode })),
}));
