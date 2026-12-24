import { Download, X } from 'lucide-react';
import { useState } from 'react';

interface InstallBannerProps {
  canInstall: boolean;
  onInstall: () => void;
}

export function InstallBanner({ canInstall, onInstall }: InstallBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!canInstall || dismissed) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      <div className="flex items-center gap-3 min-w-0">
        <Download className="h-5 w-5 shrink-0 text-amber-400" />
        <p className="truncate font-medium">Install VoxJam for offline party jams</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onInstall}
          className="min-h-[38px] rounded-lg bg-amber-500 px-3.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
        >
          Install
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install banner"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-amber-200/70 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
