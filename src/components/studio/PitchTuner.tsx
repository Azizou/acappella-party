import { useEffect, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import type { NoteName, PitchReading, ScaleType } from '../../types';

interface PitchTunerProps {
  keyRoot: NoteName;
  scale: ScaleType;
  micReady: boolean;
  onEnableMic: () => void;
}

export function PitchTuner({ keyRoot, scale, micReady, onEnableMic }: PitchTunerProps) {
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  useEffect(() => {
    if (!micReady) {
      setReading(null);
      setMicLevel(0);
      return;
    }

    let rafId = 0;
    let lastUpdate = 0;

    const loop = (ts: number) => {
      if (ts - lastUpdate > 55) {
        lastUpdate = ts;
        setReading(audioEngine.detectLivePitch(keyRoot, scale));
        setMicLevel(audioEngine.getMicLevel());
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [micReady, keyRoot, scale]);

  const offsetPercent = reading ? Math.max(0, Math.min(100, 50 + reading.cents)) : 50;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#12161f]/95 p-3.5 shadow-inset sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {micReady ? (
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Mic className="h-5 w-5" />
              <span
                className="absolute bottom-1 left-1 right-1 h-1 overflow-hidden rounded-full bg-black/40"
                aria-hidden="true"
              >
                <span
                  className="block h-full bg-emerald-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onEnableMic}
              className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <MicOff className="h-4 w-4" />
              Enable Mic
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold tracking-tight text-white">
                {reading ? `${reading.noteName}${reading.octave}` : '--'}
              </span>
              <span className="font-mono text-xs text-slate-400">
                {reading ? `${reading.frequency.toFixed(1)} Hz` : `${keyRoot} ${scale}`}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              {reading ? (
                <>
                  <span className={reading.inScale ? 'text-emerald-400' : 'text-rose-400'}>
                    {reading.inScale ? 'In Key' : 'Outside Key'}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span
                    className={
                      reading.inTune
                        ? 'text-emerald-300 font-mono'
                        : reading.cents < 0
                          ? 'text-cyan-300 font-mono'
                          : 'text-amber-300 font-mono'
                    }
                  >
                    {reading.inTune
                      ? 'IN TUNE'
                      : `${reading.cents > 0 ? '+' : ''}${reading.cents.toFixed(0)} ct ${
                          reading.cents < 0 ? '♭' : '♯'
                        }`}
                  </span>
                </>
              ) : (
                <span className="text-slate-500">
                  {micReady ? 'Sing a note for live pitch & harmony guide' : 'Tap Enable Mic for tuner & recording'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Cents Gauge */}
        <div className="hidden w-40 shrink-0 sm:block md:w-56">
          <div className="flex justify-between font-mono text-[10px] text-slate-500">
            <span>-50♭</span>
            <span className="text-emerald-400/80">0</span>
            <span>+50♯</span>
          </div>
          <div className="relative mt-1 h-3 rounded-full bg-[#0b0d11] border border-white/10">
            <div className="absolute bottom-0 top-0 left-1/2 w-px -translate-x-1/2 bg-emerald-400/60" />
            <div
              className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b0d11] transition-[left] duration-75 ${
                !reading
                  ? 'bg-slate-600'
                  : reading.inTune
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]'
                    : reading.inScale
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
              }`}
              style={{ left: `${offsetPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Compact mobile cents bar */}
      <div className="mt-2.5 sm:hidden">
        <div className="relative h-2.5 rounded-full bg-[#0b0d11] border border-white/10">
          <div className="absolute bottom-0 top-0 left-1/2 w-px -translate-x-1/2 bg-emerald-400/60" />
          <div
            className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b0d11] transition-[left] duration-75 ${
              !reading ? 'bg-slate-600' : reading.inTune ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
            style={{ left: `${offsetPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
