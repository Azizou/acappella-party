import { Sliders, Trash2, Undo2, Circle, Volume2 } from 'lucide-react';
import { VOCAL_ROLES } from '../../utils/prompts';
import { formatDuration } from '../../utils/waveform';
import type { VocalTrack } from '../../types';

interface TrackLaneProps {
  track: VocalTrack;
  isArmed: boolean;
  isRecordingThis: boolean;
  isFxOpen: boolean;
  progressRatio: number; // 0..1 playhead position
  onToggleMute: () => void;
  onToggleSolo: () => void;
  onVolumeChange: (val: number) => void;
  onPanChange: (val: number) => void;
  onToggleFx: () => void;
  onArmAndRecord: () => void;
  onUndo: () => void;
  onDelete: () => void;
}

export function TrackLane({
  track,
  isArmed,
  isRecordingThis,
  isFxOpen,
  progressRatio,
  onToggleMute,
  onToggleSolo,
  onVolumeChange,
  onPanChange,
  onToggleFx,
  onArmAndRecord,
  onUndo,
  onDelete,
}: TrackLaneProps) {
  const meta = VOCAL_ROLES[track.role];

  return (
    <div
      className={`rounded-2xl border p-3 transition sm:p-3.5 ${
        isRecordingThis
          ? 'border-rose-500/70 bg-rose-500/[0.08]'
          : isArmed
            ? 'border-amber-500/45 bg-[#161b26]'
            : 'border-white/10 bg-[#12161f]'
      }`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {/* Left: Role badge, name, M/S/FX */}
        <div className="flex items-center justify-between gap-2 lg:w-64 lg:shrink-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold font-mono ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
            >
              {meta.shortCode}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{track.name}</p>
              <p className="truncate text-[11px] text-slate-400">
                {track.singerName ? `${track.singerName} · ` : ''}
                {track.hasAudio ? formatDuration(track.duration) : 'Empty lane'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              title="Mute"
              className={`min-h-[38px] min-w-[38px] rounded-lg border text-xs font-bold transition ${
                track.mute
                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
              }`}
            >
              M
            </button>
            <button
              type="button"
              onClick={onToggleSolo}
              title="Solo"
              className={`min-h-[38px] min-w-[38px] rounded-lg border text-xs font-bold transition ${
                track.solo
                  ? 'border-amber-500/60 bg-amber-500/25 text-amber-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
              }`}
            >
              S
            </button>
            <button
              type="button"
              onClick={onToggleFx}
              title="Vocal FX"
              className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border transition ${
                isFxOpen
                  ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
              }`}
            >
              <Sliders className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center: Peak waveform bar with playhead */}
        <div className="relative flex h-12 flex-1 items-center gap-[2px] overflow-hidden rounded-xl border border-white/5 bg-[#0b0d11] px-2">
          {track.hasAudio && track.peaks.length > 0 ? (
            <>
              {track.peaks.map((peak, i) => (
                <span
                  key={i}
                  className="w-full rounded-full transition-opacity"
                  style={{
                    height: `${Math.max(10, peak * 82)}%`,
                    backgroundColor: track.mute ? 'rgba(100,116,139,0.35)' : track.color,
                    opacity: track.mute ? 0.4 : 0.78,
                  }}
                />
              ))}
              {/* Playhead */}
              <div
                className="pointer-events-none absolute bottom-0 top-0 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                style={{ left: `${Math.max(0, Math.min(100, progressRatio * 100))}%` }}
              />
            </>
          ) : (
            <div className="flex w-full items-center justify-center text-xs text-slate-500">
              {isRecordingThis ? 'Recording live take…' : 'Tap REC to record this vocal lane'}
            </div>
          )}
        </div>

        {/* Right: Volume/Pan + Re-record / Undo / Delete */}
        <div className="flex flex-wrap items-center justify-between gap-3 lg:w-72 lg:shrink-0 lg:flex-nowrap">
          <div className="flex flex-1 items-center gap-2 min-w-[140px]">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.01}
              value={track.volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label={`${track.name} volume`}
              className="studio-slider flex-1"
            />
            <select
              value={track.pan.toFixed(1)}
              onChange={(e) => onPanChange(Number(e.target.value))}
              aria-label={`${track.name} pan`}
              className="h-8 rounded-lg border border-white/10 bg-[#0b0d11] px-1.5 font-mono text-[10px] text-slate-300 outline-none"
            >
              <option value="-0.8">L80</option>
              <option value="-0.4">L40</option>
              <option value="0.0">C</option>
              <option value="0.4">R40</option>
              <option value="0.8">R80</option>
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onArmAndRecord}
              title={track.hasAudio ? 'Re-record lane' : 'Record lane'}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                isRecordingThis
                  ? 'border-rose-500 bg-rose-500 text-white animate-pulse'
                  : 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
              }`}
            >
              <Circle className="h-3 w-3 fill-current" />
              {track.hasAudio ? 'Redo' : 'Rec'}
            </button>
            <button
              type="button"
              onClick={onUndo}
              disabled={!track.canUndo}
              title="Undo last take"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 disabled:opacity-30"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              title="Delete track"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
