import { useEffect, useRef } from 'react';
import { audioEngine } from '../../audio/AudioEngine';

interface LiveVisualizerProps {
  isPlaying: boolean;
  isRecording: boolean;
}

export function LiveVisualizer({ isPlaying, isRecording }: LiveVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const data = audioEngine.getMasterVisualizerData();
      const barCount = 40;

      if (data && (isPlaying || isRecording)) {
        const freq = data.frequency;
        const gap = w * 0.008;
        const barW = (w - gap * (barCount - 1)) / barCount;

        for (let i = 0; i < barCount; i++) {
          const binIdx = Math.floor((i / barCount) * Math.min(freq.length, 96));
          const val = freq[binIdx] / 255;
          const barH = Math.max(h * 0.08, val * h * 0.88);
          const x = i * (barW + gap);
          const y = (h - barH) / 2;

          ctx.fillStyle = isRecording
            ? `rgba(244, 63, 94, ${0.35 + val * 0.65})`
            : `rgba(245, 158, 11, ${0.28 + val * 0.72})`;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, barW / 2);
          ctx.fill();
        }
      } else {
        // Subtle idle center line with gentle breathing dots
        const t = performance.now() / 1000;
        const gap = w * 0.008;
        const barW = (w - gap * (barCount - 1)) / barCount;
        for (let i = 0; i < barCount; i++) {
          const wave = (Math.sin(t * 1.6 + i * 0.35) + 1) * 0.5;
          const barH = h * (0.07 + wave * 0.08);
          const x = i * (barW + gap);
          const y = (h - barH) / 2;
          ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, barW / 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isRecording]);

  return (
    <canvas
      ref={canvasRef}
      className="h-12 w-full rounded-xl bg-[#0b0d11]/80 px-2"
      aria-label="Live audio spectrum visualizer"
    />
  );
}
