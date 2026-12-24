import { useEffect } from 'react';
import { audioEngine } from './audio/AudioEngine';
import { generateDemoJam } from './audio/DemoGenerator';
import { useSessionStore } from './store/useSessionStore';
import { trackAudioBuffers, trackPcmChannels, useTracksStore } from './store/useTracksStore';
import { usePartyStore } from './store/usePartyStore';
import { usePWAInstall } from './hooks/usePWAInstall';
import { LobbyScreen } from './components/lobby/LobbyScreen';
import { SetupScreen } from './components/setup/SetupScreen';
import { StudioScreen } from './components/studio/StudioScreen';
import { ExportModal } from './components/export/ExportModal';
import type { StoredSessionRecord } from './types';

export function App() {
  const { screen, setScreen, resetSession, updateSession, exportModalOpen, setExportModalOpen, setArmedTrackId } =
    useSessionStore();
  const { setTracks, clearAllAudioResources } = useTracksStore();
  const { setPlayers } = usePartyStore();
  const { canInstall, promptInstall } = usePWAInstall();

  // Cleanup audio resources cleanly on unmount
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && useSessionStore.getState().isRecording) {
        audioEngine.stopTransport();
        useSessionStore.getState().setTransport({ isPlaying: false, isRecording: false, isCountingIn: false });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      audioEngine.dispose();
    };
  }, []);

  const handleNewJam = () => {
    audioEngine.stopTransport();
    clearAllAudioResources();
    resetSession();
    setScreen('setup');
  };

  const handleLoadDemo = async () => {
    audioEngine.stopTransport();
    clearAllAudioResources();
    resetSession({
      title: 'Neon A Cappella Demo',
      bpm: 112,
      keyRoot: 'C',
      scale: 'Major',
      timeSignature: '4/4',
      loopBars: 4,
    });
    const demo = await generateDemoJam(112, 'C', 'Major', '4/4', 4, 44100);
    for (const [id, buf] of demo.buffers.entries()) {
      trackAudioBuffers.set(id, buf);
      const ch = new Float32Array(buf.length);
      ch.set(buf.getChannelData(0));
      trackPcmChannels.set(id, { channels: [ch], sampleRate: buf.sampleRate });
    }
    setTracks(demo.tracks);
    setArmedTrackId(demo.tracks[demo.tracks.length - 1]?.id ?? null);
    setScreen('studio');
  };

  const handleResumeSession = async (record: StoredSessionRecord) => {
    audioEngine.stopTransport();
    clearAllAudioResources();
    updateSession(record.session);
    setPlayers(record.players);

    for (const [trackId, pcm] of Object.entries(record.trackBuffers)) {
      const buf = await audioEngine.createAudioBufferFromChannels(pcm.channels, pcm.sampleRate);
      trackAudioBuffers.set(trackId, buf);
      trackPcmChannels.set(trackId, pcm);
    }

    setTracks(record.tracks.map((t) => ({ ...t, canUndo: false })));
    setArmedTrackId(record.tracks[0]?.id ?? null);
    setScreen('studio');
  };

  return (
    <div className="min-h-full w-full">
      {screen === 'lobby' && (
        <LobbyScreen
          canInstall={canInstall}
          onInstall={() => void promptInstall()}
          onNewJam={handleNewJam}
          onLoadDemo={handleLoadDemo}
          onResumeSession={handleResumeSession}
        />
      )}

      {screen === 'setup' && (
        <SetupScreen onBack={() => setScreen('lobby')} onEnterStudio={() => setScreen('studio')} />
      )}

      {screen === 'studio' && (
        <StudioScreen onBackToLobby={() => setScreen('lobby')} onOpenSetup={() => setScreen('setup')} />
      )}

      <ExportModal open={exportModalOpen} onClose={() => setExportModalOpen(false)} />
    </div>
  );
}

export default App;
