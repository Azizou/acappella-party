import { useEffect, useState } from 'react';
import {
  Download,
  Headphones,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { useAudioStore } from '../../store/useAudioStore';
import { useSessionStore } from '../../store/useSessionStore';
import { trackAudioBuffers, trackPcmChannels, useTracksStore } from '../../store/useTracksStore';
import { usePartyStore } from '../../store/usePartyStore';
import { saveSessionToDb } from '../../store/persistence';
import { getLoopDurationSeconds, getTotalLoopBeats } from '../../utils/schedulerMath';
import { ROLE_LIST, VOCAL_ROLES } from '../../utils/prompts';
import { LiveVisualizer } from './LiveVisualizer';
import { PitchTuner } from './PitchTuner';
import { TrackLane } from './TrackLane';
import { TrackFxDrawer } from './TrackFxDrawer';
import { ReferencePitchPad } from './ReferencePitchPad';
import { HeadphoneModal } from '../common/HeadphoneModal';
import { useWakeLock } from '../../hooks/useWakeLock';
import type { VocalRole } from '../../types';

interface StudioScreenProps {
  onBackToLobby: () => void;
  onOpenSetup: () => void;
}

export function StudioScreen({ onBackToLobby, onOpenSetup }: StudioScreenProps) {
  const {
    latencyOffsetMs,
    masterVolume,
    setMasterVolume,
    metronomeEnabled,
    setMetronomeEnabled,
    monitoringEnabled,
    setMonitoringEnabled,
    noisyEnvironmentMode,
    micReady,
    micError,
    setMicStatus,
    setContextStatus,
  } = useAudioStore();

  const {
    session,
    isPlaying,
    isRecording,
    isCountingIn,
    countInRemaining,
    currentBar,
    currentBeat,
    currentStep,
    totalBeats,
    armedTrackId,
    setTransport,
    setArmedTrackId,
    setExportModalOpen,
  } = useSessionStore();

  const {
    tracks,
    selectedFxTrackId,
    addTrack,
    removeTrack,
    updateTrack,
    updateTrackFx,
    toggleMute,
    toggleSolo,
    commitTake,
    undoLastTake,
    setSelectedFxTrackId,
  } = useTracksStore();

  const {
    players,
    activePlayerIndex,
    roundNumber,
    currentPrompt,
    headphoneWarningDismissed,
    nextSinger,
    rerollPrompt,
    dismissHeadphoneWarning,
  } = usePartyStore();

  const [pitchPadOpen, setPitchPadOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [headphoneModalOpen, setHeadphoneModalOpen] = useState(false);
  const [activeRecTrackId, setActiveRecTrackId] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const activePlayer = players[activePlayerIndex] ?? null;

  // Keep screen awake during active studio playback or recording
  useWakeLock(isPlaying || isRecording || isCountingIn);

  // Sync scheduler config when session params or metronome change
  useEffect(() => {
    audioEngine.updateSchedulerConfig({
      bpm: session.bpm,
      timeSignature: session.timeSignature,
      loopBars: session.loopBars,
      countInBars: session.countInBars,
      metronomeEnabled,
    });
    setTransport({ totalBeats: getTotalLoopBeats(session.loopBars, session.timeSignature) });
  }, [session.bpm, session.timeSignature, session.loopBars, session.countInBars, metronomeEnabled, setTransport]);

  // Sync live mix graph when tracks change
  useEffect(() => {
    audioEngine.syncTrackMix(tracks);
  }, [tracks]);

  // Sync master volume
  useEffect(() => {
    audioEngine.setMasterVolume(masterVolume);
  }, [masterVolume]);

  // Wire scheduler callbacks once
  useEffect(() => {
    audioEngine.onTick = (ev) => {
      setTransport({
        currentBar: ev.isCountIn ? 0 : ev.bar,
        currentBeat: ev.beat,
        currentStep: ev.isCountIn ? 0 : ev.step,
        totalBeats: ev.totalBeats,
        isCountingIn: ev.isCountIn,
        countInRemaining: ev.countInRemaining,
      });
    };

    audioEngine.onCountInComplete = () => {
      setTransport({ isCountingIn: false, countInRemaining: 0, isRecording: true });
      audioEngine.startRecordingCapture();
    };

    audioEngine.onLoopBoundary = () => {
      // If we are currently recording, stop at the loop boundary and commit take!
      const s = useSessionStore.getState();
      if (s.isRecording && !s.isCountingIn) {
        void finishRecordingTake();
      }
    };

    return () => {
      audioEngine.onTick = undefined;
      audioEngine.onCountInComplete = undefined;
      audioEngine.onLoopBoundary = undefined;
    };
  });

  const persistCurrentSession = async (label = 'Saved locally') => {
    try {
      const currentTracks = useTracksStore.getState().tracks;
      const currentSession = useSessionStore.getState().session;
      const currentPlayers = usePartyStore.getState().players;
      await saveSessionToDb(currentSession, currentTracks, currentPlayers, trackPcmChannels);
      setSaveToast(label);
      window.setTimeout(() => setSaveToast(null), 1800);
    } catch {
      // Ignore IndexedDB quota/transient errors
    }
  };

  const ensureMic = async (): Promise<boolean> => {
    const res = await audioEngine.requestMicrophone({ noisyEnvironmentMode });
    setContextStatus(audioEngine.contextState, audioEngine.sampleRate);
    if (res.ok) {
      setMicStatus(true, null, res.mode);
      return true;
    }
    setMicStatus(false, res.error);
    return false;
  };

  const handleTogglePlay = async () => {
    if (isPlaying || isRecording || isCountingIn) {
      if (isRecording) {
        await finishRecordingTake();
      }
      audioEngine.stopTransport();
      setTransport({ isPlaying: false, isRecording: false, isCountingIn: false, countInRemaining: 0 });
      setActiveRecTrackId(null);
      return;
    }

    await audioEngine.ensureContext();
    setContextStatus(audioEngine.contextState, audioEngine.sampleRate);
    await audioEngine.startTransport(tracks, trackAudioBuffers, false);
    setTransport({ isPlaying: true, isRecording: false, isCountingIn: false });
  };

  const startRecordForTrack = async (trackId: string) => {
    if (isRecording || isCountingIn) {
      await finishRecordingTake();
      audioEngine.stopTransport();
      setTransport({ isPlaying: false, isRecording: false, isCountingIn: false, countInRemaining: 0 });
      setActiveRecTrackId(null);
      return;
    }

    if (!headphoneWarningDismissed) {
      setHeadphoneModalOpen(true);
    }

    const ok = micReady ? true : await ensureMic();
    if (!ok) return;

    setArmedTrackId(trackId);
    setActiveRecTrackId(trackId);
    setTransport({ isPlaying: true, isCountingIn: true, isRecording: false });
    await audioEngine.startTransport(tracks, trackAudioBuffers, true);
  };

  const finishRecordingTake = async () => {
    const targetId = activeRecTrackId ?? armedTrackId;
    const loopDuration = getLoopDurationSeconds(session.bpm, session.loopBars, session.timeSignature);
    setTransport({ isRecording: false, isCountingIn: false, countInRemaining: 0 });
    setActiveRecTrackId(null);

    const captured = await audioEngine.stopRecordingCaptureAndAlign(loopDuration, latencyOffsetMs);
    if (captured && targetId) {
      commitTake(targetId, captured.buffer, captured.channels, captured.sampleRate, activePlayer?.name);
      // Restart loop smoothly with the new layer included
      if (useSessionStore.getState().isPlaying) {
        const ctx = await audioEngine.ensureContext();
        audioEngine.scheduleLoopTracks(useTracksStore.getState().tracks, trackAudioBuffers, ctx.currentTime + 0.03);
      }
      await persistCurrentSession('Take saved');
    }
  };

  const handleGlobalRecord = async () => {
    if (isRecording || isCountingIn) {
      await finishRecordingTake();
      audioEngine.stopTransport();
      setTransport({ isPlaying: false, isRecording: false, isCountingIn: false, countInRemaining: 0 });
      return;
    }

    let targetId = armedTrackId;
    if (!targetId || !tracks.some((t) => t.id === targetId)) {
      const role: VocalRole = activePlayer?.role ?? 'Lead';
      const newTrack = addTrack(role, undefined, activePlayer?.name);
      targetId = newTrack.id;
      setArmedTrackId(targetId);
    }
    await startRecordForTrack(targetId);
  };

  const handleAddTrack = (role: VocalRole) => {
    const t = addTrack(role, undefined, activePlayer?.name);
    setArmedTrackId(t.id);
    setAddMenuOpen(false);
  };

  const handleNextSinger = () => {
    const next = nextSinger();
    if (next) {
      const t = addTrack(next.role, `${next.name}'s ${next.role}`, next.name);
      setArmedTrackId(t.id);
    }
  };

  const handleToggleMonitor = () => {
    if (!monitoringEnabled && !headphoneWarningDismissed) {
      setHeadphoneModalOpen(true);
    }
    const next = !monitoringEnabled;
    setMonitoringEnabled(next);
    audioEngine.setMonitoringEnabled(next);
  };

  const selectedFxTrack = tracks.find((t) => t.id === selectedFxTrackId) ?? null;
  const progressRatio = totalBeats > 0 ? (currentStep + 0.5) / totalBeats : 0;

  return (
    <div className="flex min-h-full flex-col pb-24">
      {/* Top Transport Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0d11]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.stopTransport();
                setTransport({ isPlaying: false, isRecording: false, isCountingIn: false });
                onBackToLobby();
              }}
              aria-label="Back to lobby"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onOpenSetup}
              className="flex min-h-[44px] flex-col items-start justify-center rounded-xl border border-white/10 bg-[#12161f] px-3 text-left hover:border-white/25"
            >
              <span className="font-mono text-xs font-semibold text-amber-300">
                {session.bpm} BPM · {session.keyRoot} {session.scale === 'Major' ? 'Maj' : session.scale === 'Minor' ? 'Min' : session.scale}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {session.timeSignature} · {session.loopBars} bars
              </span>
            </button>
          </div>

          {/* Center Transport Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Stop' : 'Play'}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition active:scale-95 ${
                isPlaying && !isRecording
                  ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25'
                  : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {isPlaying ? <Square className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>

            <button
              type="button"
              onClick={handleGlobalRecord}
              aria-label={isRecording || isCountingIn ? 'Stop recording' : 'Record'}
              className={`relative flex h-12 w-12 items-center justify-center rounded-full border-2 transition active:scale-95 ${
                isRecording
                  ? 'border-rose-300 bg-rose-500 text-white shadow-lg shadow-rose-500/35'
                  : isCountingIn
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-rose-500/60 bg-rose-500/20 text-rose-400 hover:bg-rose-500/35'
              }`}
            >
              {isCountingIn ? (
                <>
                  <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-amber-400" />
                  <span className="font-mono text-lg font-bold">{countInRemaining}</span>
                </>
              ) : isRecording ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <span className="h-4 w-4 rounded-full bg-rose-500" />
              )}
            </button>
          </div>

          {/* Right: Beat counter + Metro + Settings */}
          <div className="flex items-center gap-1.5">
            <div className="hidden flex-col items-end rounded-xl border border-white/10 bg-[#12161f] px-3 py-1.5 sm:flex">
              <span className="font-mono text-sm font-bold text-white">
                {isCountingIn ? 'IN' : `${currentBar}.${currentBeat}`}
              </span>
              <span className="font-mono text-[10px] text-slate-500">BAR.BEAT</span>
            </div>
            <button
              type="button"
              onClick={() => setMetronomeEnabled(!metronomeEnabled)}
              title="Toggle Metronome Click"
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                metronomeEnabled
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              {metronomeEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={handleToggleMonitor}
              title="Live Mic Monitoring (Use Headphones)"
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                monitoringEnabled
                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                  : 'border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              <Headphones className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 pt-4 sm:px-5">
        {micError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{micError}</span>
          </div>
        )}

        {/* Active Singer Prompt Banner */}
        <section className="flex flex-col gap-2 rounded-2xl border border-amber-500/20 bg-gradient-to-r from-[#171c28] to-[#12161f] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            {activePlayer && (
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-slate-950"
                style={{ backgroundColor: activePlayer.color }}
              >
                {activePlayer.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Round {roundNumber} · {activePlayer ? `${activePlayer.name}'s Turn` : 'Open Mic'}
                </span>
                {activePlayer && (
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                    {activePlayer.role}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm font-medium text-slate-100">{currentPrompt.text}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={rerollPrompt}
            className="flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            New Prompt
          </button>
        </section>

        {/* Live Pitch Tuner + Spectrum Visualizer */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <PitchTuner
              keyRoot={session.keyRoot}
              scale={session.scale}
              micReady={micReady}
              onEnableMic={() => void ensureMic()}
            />
          </div>
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#12161f] p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Master Bus</span>
              <span className="font-mono text-[10px] text-emerald-400">LIMITER ON</span>
            </div>
            <LiveVisualizer isPlaying={isPlaying} isRecording={isRecording} />
            <div className="mt-2 flex items-center gap-2">
              <span className="font-mono text-[10px] text-slate-500">OUT</span>
              <input
                type="range"
                min={0}
                max={1.15}
                step={0.01}
                value={masterVolume}
                onChange={(e) => setMasterVolume(Number(e.target.value))}
                className="studio-slider flex-1"
                aria-label="Master output volume"
              />
              <span className="w-8 text-right font-mono text-[10px] text-slate-300">
                {Math.round(masterVolume * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* FX Drawer when a track is selected */}
        <TrackFxDrawer
          track={selectedFxTrack}
          onClose={() => setSelectedFxTrackId(null)}
          onChangeFx={updateTrackFx}
        />

        {/* Track Mixer Lanes */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">Vocal Lanes</h2>
              <span className="font-mono text-xs text-slate-500">{tracks.length}</span>
              {saveToast && (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  {saveToast}
                </span>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAddMenuOpen((v) => !v)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <Plus className="h-4 w-4" />
                Add Lane
              </button>
              {addMenuOpen && (
                <div className="absolute right-0 top-12 z-20 w-44 rounded-xl border border-white/15 bg-[#161b26] p-1.5 shadow-stage">
                  {ROLE_LIST.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleAddTrack(role)}
                      className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs font-medium text-slate-200 hover:bg-white/10"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: VOCAL_ROLES[role].color }}
                      />
                      {VOCAL_ROLES[role].label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {tracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#12161f]/60 px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">No vocal lanes yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Tap Record above to automatically create a lane for {activePlayer?.name ?? 'your first take'}, or add
                specific vocal roles.
              </p>
            </div>
          ) : (
            tracks.map((track) => (
              <TrackLane
                key={track.id}
                track={track}
                isArmed={armedTrackId === track.id}
                isRecordingThis={isRecording && activeRecTrackId === track.id}
                isFxOpen={selectedFxTrackId === track.id}
                progressRatio={isPlaying ? progressRatio : 0}
                onToggleMute={() => toggleMute(track.id)}
                onToggleSolo={() => toggleSolo(track.id)}
                onVolumeChange={(val) => updateTrack(track.id, { volume: val })}
                onPanChange={(val) => updateTrack(track.id, { pan: val })}
                onToggleFx={() => setSelectedFxTrackId(selectedFxTrackId === track.id ? null : track.id)}
                onArmAndRecord={() => void startRecordForTrack(track.id)}
                onUndo={() =>
                  void undoLastTake(track.id, (chs, sr) => audioEngine.createAudioBufferFromChannels(chs, sr))
                }
                onDelete={() => {
                  removeTrack(track.id);
                  void persistCurrentSession('Track deleted');
                }}
              />
            ))
          )}
        </section>
      </main>

      {/* Reference Pitch Pad Popover */}
      <ReferencePitchPad
        open={pitchPadOpen}
        keyRoot={session.keyRoot}
        scale={session.scale}
        onClose={() => setPitchPadOpen(false)}
      />

      {/* Bottom Action Bar */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0b0d11]/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-5xl grid-cols-4 gap-2 px-3 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => setPitchPadOpen((v) => !v)}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border text-[11px] font-semibold transition ${
              pitchPadOpen
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Music2 className="h-4 w-4" />
            Pitch Pad
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/5 text-[11px] font-semibold text-slate-300 hover:bg-white/10"
          >
            <Settings2 className="h-4 w-4" />
            Setup
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-4 w-4" />
            Export WAV
          </button>

          <button
            type="button"
            onClick={handleNextSinger}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-amber-500 text-[11px] font-bold text-slate-950 transition hover:bg-amber-400 active:scale-95"
          >
            <UserCheck className="h-4 w-4" />
            Next Singer
          </button>
        </div>
      </footer>

      <HeadphoneModal
        open={headphoneModalOpen}
        onAcknowledge={() => {
          dismissHeadphoneWarning();
          setHeadphoneModalOpen(false);
        }}
      />
    </div>
  );
}
