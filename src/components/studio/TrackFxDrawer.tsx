import { X, RotateCcw } from 'lucide-react';
import { DEFAULT_FX } from '../../store/useTracksStore';
import type { VocalTrack } from '../../types';

interface TrackFxDrawerProps {
  track: VocalTrack | null;
  onClose: () => void;
  onChangeFx: (trackId: string, partial: Partial<VocalTrack['fx']>) => void;
}

export function TrackFxDrawer({ track, onClose, onChangeFx }: TrackFxDrawerProps) {
  if (!track) return null;

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    display: string,
    key: keyof VocalTrack['fx'],
  ) => (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        <span className="font-mono text-slate-400">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChangeFx(track.id, { [key]: Number(e.target.value) })}
        className="studio-slider mt-1.5 w-full"
      />
    </div>
  );

  return (
    <div className="rounded-2xl border border-white/15 bg-[#161b26] p-4 shadow-stage">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: track.color }} />
          <h3 className="truncate font-display text-sm font-semibold text-white">
            FX Rack — {track.name}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeFx(track.id, { ...DEFAULT_FX })}
            aria-label="Reset FX"
            className="flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close FX rack"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-white/5 bg-[#0b0d11]/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">3-Band EQ</p>
          {slider(
            'Low (200Hz)',
            track.fx.eqLowGain,
            -12,
            12,
            0.5,
            `${track.fx.eqLowGain >= 0 ? '+' : ''}${track.fx.eqLowGain.toFixed(1)} dB`,
            'eqLowGain',
          )}
          {slider(
            'Mid (1.2kHz)',
            track.fx.eqMidGain,
            -12,
            12,
            0.5,
            `${track.fx.eqMidGain >= 0 ? '+' : ''}${track.fx.eqMidGain.toFixed(1)} dB`,
            'eqMidGain',
          )}
          {slider(
            'High (4kHz)',
            track.fx.eqHighGain,
            -12,
            12,
            0.5,
            `${track.fx.eqHighGain >= 0 ? '+' : ''}${track.fx.eqHighGain.toFixed(1)} dB`,
            'eqHighGain',
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-white/5 bg-[#0b0d11]/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">Compressor</p>
          {slider(
            'Threshold',
            track.fx.compThreshold,
            -40,
            0,
            1,
            `${track.fx.compThreshold} dB`,
            'compThreshold',
          )}
          {slider(
            'Ratio',
            track.fx.compRatio,
            1,
            12,
            0.5,
            `${track.fx.compRatio.toFixed(1)}:1`,
            'compRatio',
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-white/5 bg-[#0b0d11]/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Studio Reverb</p>
          {slider(
            'Send Level',
            track.fx.reverbSend,
            0,
            1,
            0.02,
            `${Math.round(track.fx.reverbSend * 100)}%`,
            'reverbSend',
          )}
          <p className="text-[11px] leading-relaxed text-slate-500">
            Routes to the shared procedural hall convolution reverb bus.
          </p>
        </div>
      </div>
    </div>
  );
}
