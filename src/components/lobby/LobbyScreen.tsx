import { useEffect, useState } from 'react';
import { Mic, Play, Plus, Sparkles, Trash2, Users, Clock, Disc3 } from 'lucide-react';
import { InstallBanner } from '../common/InstallBanner';
import { deleteSessionFromDb, listSavedSessions } from '../../store/persistence';
import type { StoredSessionRecord } from '../../types';

interface LobbyScreenProps {
  canInstall: boolean;
  onInstall: () => void;
  onNewJam: () => void;
  onLoadDemo: () => Promise<void>;
  onResumeSession: (record: StoredSessionRecord) => Promise<void>;
}

export function LobbyScreen({
  canInstall,
  onInstall,
  onNewJam,
  onLoadDemo,
  onResumeSession,
}: LobbyScreenProps) {
  const [savedSessions, setSavedSessions] = useState<StoredSessionRecord[]>([]);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const refreshSaved = async () => {
    try {
      const list = await listSavedSessions();
      setSavedSessions(list);
    } catch {
      setSavedSessions([]);
    }
  };

  useEffect(() => {
    refreshSaved();
  }, []);

  const handleDemo = async () => {
    setLoadingDemo(true);
    try {
      await onLoadDemo();
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteSessionFromDb(id);
    await refreshSaved();
  };

  return (
    <div className="mx-auto flex min-h-full max-w-4xl flex-col px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6">
        <InstallBanner canInstall={canInstall} onInstall={onInstall} />
      </div>

      {/* Hero Stage Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#12161f]/90 p-6 shadow-stage sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
                <Mic className="h-6 w-6 stroke-[2.3]" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  VoxJam
                </h1>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-400">
                  A Cappella Party Studio
                </p>
              </div>
            </div>

            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              Gather around one phone or pass it down the couch. Layer harmonies, beatbox loops, and vocal bass with
              real-time pitch feedback and instant WAV mixdowns.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onNewJam}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
              >
                <Plus className="h-5 w-5" />
                Create New Jam
              </button>
              <button
                type="button"
                onClick={handleDemo}
                disabled={loadingDemo}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 text-sm font-semibold text-white transition hover:bg-white/10 active:scale-[0.98] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-cyan-400" />
                {loadingDemo ? 'Synthesizing Demo…' : 'Load Demo Jam'}
              </button>
            </div>
          </div>

          {/* Visual Lane Preview */}
          <div className="hidden w-56 shrink-0 flex-col gap-2.5 rounded-2xl border border-white/10 bg-[#0b0d11]/80 p-4 md:flex">
            {[
              { label: 'Beatbox', color: 'bg-emerald-400', bars: [65, 35, 80, 45, 70, 30, 85, 50] },
              { label: 'Bass', color: 'bg-cyan-400', bars: [75, 65, 45, 55, 80, 70, 40, 60] },
              { label: 'Harmony', color: 'bg-sky-400', bars: [45, 55, 65, 60, 50, 70, 65, 55] },
              { label: 'Lead', color: 'bg-amber-400', bars: [30, 70, 90, 65, 45, 85, 95, 55] },
            ].map((lane) => (
              <div key={lane.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                  <span>{lane.label}</span>
                  <span className="font-mono text-[10px] text-slate-500">4 BARS</span>
                </div>
                <div className="flex h-7 items-center gap-1 rounded-lg bg-white/[0.04] px-2">
                  {lane.bars.map((h, i) => (
                    <span
                      key={i}
                      className={`w-full rounded-full ${lane.color}/80`}
                      style={{ height: `${Math.max(18, h * 0.72)}%` }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Feature Highlights */}
      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#12161f]/75 p-4">
          <div className="flex items-center gap-2.5 text-amber-400">
            <Users className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-white">Pass-the-Phone Queue</h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Assign Lead, Bass, Beatbox, Tenor, Alto, or Wildcard FX with random party challenge prompts.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#12161f]/75 p-4">
          <div className="flex items-center gap-2.5 text-emerald-400">
            <Disc3 className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-white">Live Pitch &amp; FX Chain</h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            YIN pitch tuner, in-key guide, 3-band EQ, compression, and procedural studio reverb per lane.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#12161f]/75 p-4">
          <div className="flex items-center gap-2.5 text-cyan-400">
            <Clock className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-white">Offline &amp; WAV Export</h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Auto-saved locally in IndexedDB. Render a 16-bit PCM WAV mixdown or share straight from mobile.
          </p>
        </div>
      </section>

      {/* Saved Jams */}
      <section className="mt-8 flex-1">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Saved Jams</h2>
          <span className="font-mono text-xs text-slate-500">{savedSessions.length} local</span>
        </div>

        {savedSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-[#12161f]/40 px-6 py-10 text-center">
            <p className="text-sm text-slate-400">
              No saved sessions yet. Start a new jam or load the synthesized Demo Jam to jump right in.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {savedSessions.map((record) => (
              <div
                key={record.session.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12161f] p-4 transition hover:border-white/20"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-white">{record.session.title}</h3>
                  <p className="mt-0.5 font-mono text-xs text-slate-400">
                    {record.session.bpm} BPM · {record.session.keyRoot} {record.session.scale} ·{' '}
                    {record.tracks.length} tracks
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onResumeSession(record)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-amber-500 hover:text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(record.session.id)}
                    aria-label={`Delete ${record.session.title}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
