import { useEffect, useRef, useState } from 'react';
import { Download, Save, Share2, X, CheckCircle2, Disc3 } from 'lucide-react';
import { renderMixdownToWav, type MixdownResult } from '../../audio/MixdownExporter';
import { useAudioStore } from '../../store/useAudioStore';
import { useSessionStore } from '../../store/useSessionStore';
import { trackAudioBuffers, trackPcmChannels, useTracksStore } from '../../store/useTracksStore';
import { usePartyStore } from '../../store/usePartyStore';
import { saveSessionToDb } from '../../store/persistence';
import { getLoopDurationSeconds } from '../../utils/schedulerMath';
import { formatDuration } from '../../utils/waveform';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

export function ExportModal({ open, onClose }: ExportModalProps) {
  const { session } = useSessionStore();
  const { tracks } = useTracksStore();
  const { players } = usePartyStore();
  const { masterVolume } = useAudioStore();

  const [rendering, setRendering] = useState(false);
  const [mixdown, setMixdown] = useState<MixdownResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const lastUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setError(null);
    setSavedOk(false);

    const hasAudio = tracks.some((t) => t.hasAudio && trackAudioBuffers.has(t.id));
    if (!hasAudio) {
      setMixdown(null);
      setError('Record at least one vocal lane or load the Demo Jam before exporting.');
      return;
    }

    const render = async () => {
      setRendering(true);
      try {
        const loopDuration = getLoopDurationSeconds(session.bpm, session.loopBars, session.timeSignature);
        const result = await renderMixdownToWav(tracks, trackAudioBuffers, loopDuration, masterVolume, 44100);
        if (cancelled) {
          URL.revokeObjectURL(result.url);
          return;
        }
        if (lastUrlRef.current) {
          URL.revokeObjectURL(lastUrlRef.current);
        }
        lastUrlRef.current = result.url;
        setMixdown(result);
      } catch (err) {
        if (!cancelled) {
          setError((err as Error)?.message || 'Failed to render mixdown.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void render();

    return () => {
      cancelled = true;
    };
  }, [open, tracks, session, masterVolume]);

  useEffect(() => {
    return () => {
      if (lastUrlRef.current) {
        URL.revokeObjectURL(lastUrlRef.current);
        lastUrlRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const safeFileName = `${session.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voxjam'}.wav`;

  const handleDownload = () => {
    if (!mixdown) return;
    const a = document.createElement('a');
    a.href = mixdown.url;
    a.download = safeFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShare = async () => {
    if (!mixdown) return;
    const file = new File([mixdown.blob], safeFileName, { type: 'audio/wav' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: session.title,
          text: `Check out our a cappella jam "${session.title}" made in VoxJam!`,
          files: [file],
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      handleDownload();
    }
  };

  const handleSave = async () => {
    await saveSessionToDb(session, tracks, players, trackPcmChannels);
    setSavedOk(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#12161f] p-6 shadow-stage"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Disc3 className={`h-5 w-5 ${rendering ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Mixdown &amp; Export</h2>
              <p className="font-mono text-xs text-slate-400">
                {session.title} · {session.bpm} BPM · {session.keyRoot} {session.scale}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          {rendering ? (
            <div className="rounded-xl border border-white/10 bg-[#0b0d11] px-4 py-10 text-center text-sm text-slate-300">
              Rendering layered mixdown offline with brick-wall limiter…
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-6 text-center text-sm text-rose-200">
              {error}
            </div>
          ) : mixdown ? (
            <div className="space-y-4">
              {/* Waveform Preview */}
              <div className="flex h-20 items-center gap-[2px] rounded-xl border border-white/10 bg-[#0b0d11] px-3">
                {mixdown.peaks.map((p, idx) => (
                  <span
                    key={idx}
                    className="w-full rounded-full bg-gradient-to-t from-cyan-500 to-amber-400"
                    style={{ height: `${Math.max(8, p * 86)}%` }}
                  />
                ))}
              </div>

              <audio controls src={mixdown.url} className="w-full" />

              <div className="flex justify-between font-mono text-[11px] text-slate-400">
                <span>16-bit PCM WAV · Stereo · {(mixdown.sampleRate / 1000).toFixed(1)} kHz</span>
                <span>{formatDuration(mixdown.duration)}</span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={!mixdown || rendering}
            onClick={handleDownload}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            WAV
          </button>
          <button
            type="button"
            disabled={!mixdown || rendering}
            onClick={() => void handleShare()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
          >
            <Share2 className="h-4 w-4" />
            Share
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            {savedOk ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {savedOk ? 'Saved' : 'Save Jam'}
          </button>
        </div>
      </div>
    </div>
  );
}
