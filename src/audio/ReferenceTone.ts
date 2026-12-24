import { getTriadFrequencies, noteToFrequency } from '../utils/pitchMath';
import type { NoteName, ScaleType } from '../types';

/**
 * Generates warm, gentle reference tones and starting chords so singers can
 * lock onto their pitch before recording a take.
 */
export class ReferenceTone {
  private activeNodes: { oscs: OscillatorNode[]; gain: GainNode } | null = null;

  public playFrequencies(ctx: AudioContext, destination: AudioNode, frequencies: number[], durationSec = 1.4): void {
    this.stop();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);

    const perVoicePeak = 0.22 / Math.max(1, frequencies.length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(perVoicePeak, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(perVoicePeak * 0.72, now + durationSec * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    filter.connect(gain);
    gain.connect(destination);

    const oscs: OscillatorNode[] = [];
    for (const freq of frequencies) {
      const osc = ctx.createOscillator();
      osc.type = frequencies.length > 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
      oscs.push(osc);
    }

    this.activeNodes = { oscs, gain };
    const cleanup = () => {
      try {
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected
      }
      if (this.activeNodes?.gain === gain) {
        this.activeNodes = null;
      }
    };
    oscs[0].onended = cleanup;
  }

  public playNote(ctx: AudioContext, destination: AudioNode, note: NoteName, octave = 4, durationSec = 1.2): void {
    this.playFrequencies(ctx, destination, [noteToFrequency(note, octave)], durationSec);
  }

  public playChord(ctx: AudioContext, destination: AudioNode, keyRoot: NoteName, scale: ScaleType, octave = 4): void {
    this.playFrequencies(ctx, destination, getTriadFrequencies(keyRoot, scale, octave), 1.8);
  }

  public stop(): void {
    if (!this.activeNodes) return;
    const { oscs, gain } = this.activeNodes;
    this.activeNodes = null;
    try {
      gain.gain.cancelScheduledValues(0);
      gain.gain.value = 0;
      for (const osc of oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped oscillators
        }
      }
      gain.disconnect();
    } catch {
      // Ignore cleanup errors
    }
  }
}
