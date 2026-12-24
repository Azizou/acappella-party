import { useState } from 'react';
import { Activity, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { useAudioStore } from '../../store/useAudioStore';

interface LatencyWizardModalProps {
  open: boolean;
  onClose: () => void;
}

export function LatencyWizardModal({ open, onClose }: LatencyWizardModalProps) {
  const { latencyOffsetMs, setLatencyOffsetMs, setMicStatus, noisyEnvironmentMode } = useAudioStore();
  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  if (!open) return null;

  const runTest = async () => {
    setStatus('running');
    setMessage('Clap sharply in time with the 4 clicks...');
    const res = await audioEngine.runClapCalibration();
    if (res.ok) {
      setMicStatus(true, null, audioEngine.captureMode);
      setLatencyOffsetMs(res.latencyMs);
      setStatus('success');
      setMessage(`Measured round-trip latency: ${res.latencyMs} ms. Applied automatically!`);
    } else {
      setStatus('error');
      setMessage(res.error);
    }
  };

  const ensureMicNote = noisyEnvironmentMode
    ? 'Tip: Turn off Noisy Party Mic briefly for sharper clap transients.'
    : 'Hold the device ~30 cm away and clap crisply on each of the 4 ticks.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12161f] p-6 shadow-stage"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Activity className="h-5 w-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calibration wizard"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="mt-4 font-display text-xl font-semibold text-white">Latency Calibration</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
          Every phone and browser introduces slight audio delay. Run a quick 4-clap test so overdubbed harmonies lock
          right onto the beat.
        </p>
        <p className="mt-2 text-xs text-slate-400">{ensureMicNote}</p>

        <div className="mt-5 rounded-xl border border-white/10 bg-[#0b0d11] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Manual Offset</span>
            <span className="font-mono text-sm font-semibold text-cyan-300">{latencyOffsetMs} ms</span>
          </div>
          <input
            type="range"
            min={-60}
            max={250}
            step={1}
            value={latencyOffsetMs}
            onChange={(e) => setLatencyOffsetMs(Number(e.target.value))}
            className="studio-slider mt-3 w-full"
          />
          <div className="mt-1 flex justify-between text-[11px] font-mono text-slate-500">
            <span>-60 ms</span>
            <span>0 ms</span>
            <span>250 ms</span>
          </div>
        </div>

        {message && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              status === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : status === 'error'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                  : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
            }`}
          >
            {status === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : status === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <Activity className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-cyan-400" />
            )}
            <span>{message}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/10 px-4 text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Done
          </button>
          <button
            type="button"
            disabled={status === 'running'}
            onClick={runTest}
            className="min-h-[44px] rounded-xl bg-cyan-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            {status === 'running' ? 'Listening…' : 'Start Clap Test'}
          </button>
        </div>
      </div>
    </div>
  );
}
