import { useState } from 'react';
import { ArrowLeft, ArrowRight, Activity, Plus, Trash2, Users, SlidersHorizontal } from 'lucide-react';
import { useSessionStore } from '../../store/useSessionStore';
import { usePartyStore } from '../../store/usePartyStore';
import { useAudioStore } from '../../store/useAudioStore';
import { NOTE_NAMES, SCALE_INTERVALS } from '../../utils/pitchMath';
import { ROLE_LIST, VOCAL_ROLES } from '../../utils/prompts';
import { LatencyWizardModal } from './LatencyWizardModal';
import type { LoopBars, NoteName, ScaleType, TimeSignature, VocalRole } from '../../types';

interface SetupScreenProps {
  onBack: () => void;
  onEnterStudio: () => void;
}

const LOOP_BAR_OPTIONS: LoopBars[] = [2, 4, 8, 16];
const TIME_SIG_OPTIONS: TimeSignature[] = ['4/4', '3/4', '6/8'];
const SCALE_OPTIONS = Object.keys(SCALE_INTERVALS) as ScaleType[];

export function SetupScreen({ onBack, onEnterStudio }: SetupScreenProps) {
  const { session, updateSession } = useSessionStore();
  const { players, addPlayer, removePlayer, updatePlayer } = usePartyStore();
  const { latencyOffsetMs, noisyEnvironmentMode, setNoisyEnvironmentMode } = useAudioStore();

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<VocalRole>('Harmony');
  const [wizardOpen, setWizardOpen] = useState(false);

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    addPlayer(newName || `Singer ${players.length + 1}`, newRole);
    setNewName('');
  };

  return (
    <div className="mx-auto flex min-h-full max-w-4xl flex-col px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-medium text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          Lobby
        </button>
        <h1 className="font-display text-lg font-semibold text-white sm:text-xl">Party Setup</h1>
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
        >
          <Activity className="h-4 w-4" />
          <span className="hidden sm:inline">Latency:</span> {latencyOffsetMs}ms
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Session Musical Settings */}
        <section className="rounded-2xl border border-white/10 bg-[#12161f] p-5 shadow-stage">
          <div className="flex items-center gap-2 text-amber-400">
            <SlidersHorizontal className="h-4 w-4" />
            <h2 className="font-display text-base font-semibold text-white">Groove &amp; Key</h2>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="jam-title" className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Jam Title
              </label>
              <input
                id="jam-title"
                type="text"
                value={session.title}
                onChange={(e) => updateSession({ title: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0b0d11] px-3.5 text-sm text-white outline-none focus:border-amber-500/60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="jam-bpm" className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Tempo (BPM)
                </label>
                <span className="font-mono text-base font-semibold text-amber-300">{session.bpm} BPM</span>
              </div>
              <input
                id="jam-bpm"
                type="range"
                min={60}
                max={180}
                value={session.bpm}
                onChange={(e) => updateSession({ bpm: Number(e.target.value) })}
                className="studio-slider mt-2 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-500">
                <span>60</span>
                <span>120</span>
                <span>180</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="key-root" className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Key Root
                </label>
                <select
                  id="key-root"
                  value={session.keyRoot}
                  onChange={(e) => updateSession({ keyRoot: e.target.value as NoteName })}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0b0d11] px-3 text-sm text-white outline-none focus:border-amber-500/60"
                >
                  {NOTE_NAMES.map((note) => (
                    <option key={note} value={note}>
                      {note}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="scale-type" className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Scale
                </label>
                <select
                  id="scale-type"
                  value={session.scale}
                  onChange={(e) => updateSession({ scale: e.target.value as ScaleType })}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0b0d11] px-3 text-sm text-white outline-none focus:border-amber-500/60"
                >
                  {SCALE_OPTIONS.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Time Signature</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {TIME_SIG_OPTIONS.map((sig) => (
                    <button
                      key={sig}
                      type="button"
                      onClick={() => updateSession({ timeSignature: sig })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold font-mono transition ${
                        session.timeSignature === sig
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0b0d11] text-slate-400 hover:text-white'
                      }`}
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Loop Bars</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {LOOP_BAR_OPTIONS.map((bars) => (
                    <button
                      key={bars}
                      type="button"
                      onClick={() => updateSession({ loopBars: bars })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold font-mono transition ${
                        session.loopBars === bars
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0b0d11] text-slate-400 hover:text-white'
                      }`}
                    >
                      {bars}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0d11] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white">Noisy Party Mic Processing</p>
                <p className="text-xs text-slate-400">
                  Enables echo cancellation &amp; noise suppression for loud rooms.
                </p>
              </div>
              <input
                type="checkbox"
                checked={noisyEnvironmentMode}
                onChange={(e) => setNoisyEnvironmentMode(e.target.checked)}
                className="h-5 w-5 accent-amber-500"
              />
            </label>
          </div>
        </section>

        {/* Party Queue */}
        <section className="flex flex-col rounded-2xl border border-white/10 bg-[#12161f] p-5 shadow-stage">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-cyan-400">
              <Users className="h-4 w-4" />
              <h2 className="font-display text-base font-semibold text-white">Singers Queue</h2>
            </div>
            <span className="font-mono text-xs text-slate-400">{players.length} players</span>
          </div>

          <form onSubmit={handleAddPlayer} className="mt-4 flex gap-2">
            <input
              type="text"
              placeholder="Singer name…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-500/60"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as VocalRole)}
              className="min-h-[44px] rounded-xl border border-white/10 bg-[#0b0d11] px-2.5 text-xs font-medium text-white outline-none focus:border-amber-500/60"
            >
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              aria-label="Add singer"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 text-white hover:bg-amber-500 hover:text-slate-950"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>

          <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
            {players.map((player) => {
              const roleMeta = VOCAL_ROLES[player.role];
              return (
                <div
                  key={player.id}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b0d11] px-3 py-2"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950"
                    style={{ backgroundColor: player.color }}
                  >
                    {player.name.slice(0, 1).toUpperCase()}
                  </span>
                  <input
                    type="text"
                    value={player.name}
                    onChange={(e) => updatePlayer(player.id, { name: e.target.value })}
                    className="min-w-0 flex-1 bg-transparent text-sm font-medium text-white outline-none"
                  />
                  <select
                    value={player.role}
                    onChange={(e) => updatePlayer(player.id, { role: e.target.value as VocalRole })}
                    className={`min-h-[34px] rounded-lg border px-2 text-xs font-semibold outline-none ${roleMeta.bgClass} ${roleMeta.textClass} ${roleMeta.borderClass}`}
                  >
                    {ROLE_LIST.map((r) => (
                      <option key={r} value={r} className="bg-[#12161f] text-white">
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removePlayer(player.id)}
                    aria-label={`Remove ${player.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onEnterStudio}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-8 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/15 transition hover:bg-amber-400 active:scale-[0.98] sm:w-auto"
        >
          Enter Studio
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      <LatencyWizardModal open={wizardOpen} onClose={() => setWizardOpen(false)} />
    </div>
  );
}
