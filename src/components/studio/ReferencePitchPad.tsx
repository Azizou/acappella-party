import { Music2, X } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { getScaleNoteNames } from '../../utils/pitchMath';
import type { NoteName, ScaleType } from '../../types';

interface ReferencePitchPadProps {
  open: boolean;
  keyRoot: NoteName;
  scale: ScaleType;
  onClose: () => void;
}

export function ReferencePitchPad({ open, keyRoot, scale, onClose }: ReferencePitchPadProps) {
  if (!open) return null;
  const notes = getScaleNoteNames(keyRoot, scale);

  return (
    <div className="fixed inset-x-0 bottom-[76px] z-40 mx-auto max-w-4xl px-4">
      <div className="rounded-2xl border border-amber-500/30 bg-[#12161f]/95 p-4 shadow-stage backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-400">
            <Music2 className="h-4 w-4" />
            <span className="font-display text-sm font-semibold text-white">
              Reference Pitch Pad — {keyRoot} {scale}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pitch pad"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => audioEngine.playReferenceChord(keyRoot, scale, 4)}
            className="min-h-[44px] rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-95"
          >
            Play {keyRoot} Chord
          </button>
          {notes.map((note) => (
            <button
              key={note}
              type="button"
              onClick={() => audioEngine.playReferenceNote(note, 4)}
              className="min-h-[44px] min-w-[48px] rounded-xl border border-white/15 bg-[#0b0d11] px-3 font-mono text-sm font-semibold text-white transition hover:border-amber-400 hover:text-amber-300 active:scale-95"
            >
              {note}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
