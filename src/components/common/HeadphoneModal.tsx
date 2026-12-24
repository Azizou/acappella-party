import { Headphones, X } from 'lucide-react';

interface HeadphoneModalProps {
  open: boolean;
  onAcknowledge: () => void;
}

export function HeadphoneModal({ open, onAcknowledge }: HeadphoneModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="headphone-warning-title"
        className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#12161f] p-6 shadow-stage"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Headphones className="h-6 w-6" />
          </div>
          <button
            type="button"
            onClick={onAcknowledge}
            aria-label="Close warning"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="headphone-warning-title" className="mt-4 font-display text-xl font-semibold text-white">
          Use Headphones for Live Monitoring
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          When layering harmonies over speakers, open microphones can cause acoustic feedback loops and bleed the
          previous track into your new take. Plug in wired headphones (Bluetooth adds latency) for the cleanest
          party jam!
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onAcknowledge}
            className="min-h-[44px] rounded-xl bg-amber-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            Got it, let&apos;s sing
          </button>
        </div>
      </div>
    </div>
  );
}
