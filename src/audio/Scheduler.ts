import {
  getSecondsPerBeat,
  getTotalLoopBeats,
  isAccentBeat,
  parseTimeSignature,
  stepToBarBeat,
} from '../utils/schedulerMath';
import type { LoopBars, TimeSignature } from '../types';

export interface SchedulerTickEvent {
  bar: number;
  beat: number;
  step: number;
  totalBeats: number;
  isCountIn: boolean;
  countInRemaining: number;
  loopStartTime: number;
  audioTime: number;
}

export interface SchedulerConfig {
  bpm: number;
  timeSignature: TimeSignature;
  loopBars: LoopBars;
  countInBars: number;
  metronomeEnabled: boolean;
}

/**
 * Sample-accurate lookahead scheduler (Chris Wilson pattern).
 * Uses AudioContext.currentTime for drift-free beat scheduling, count-in clicks,
 * and loop boundary callbacks.
 */
export class LookaheadScheduler {
  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.1;

  private timerId: number | null = null;
  private isRunning = false;
  private nextNoteTime = 0;
  private currentStep = 0;
  private countInStepsLeft = 0;
  private currentLoopStartTime = 0;

  private config: SchedulerConfig;
  private ctx: AudioContext | null = null;
  private clickDest: AudioNode | null = null;

  public onTick?: (event: SchedulerTickEvent) => void;
  public onLoopBoundary?: (loopStartTime: number) => void;
  public onCountInComplete?: (loopStartTime: number) => void;

  constructor(initialConfig: SchedulerConfig) {
    this.config = { ...initialConfig };
  }

  public updateConfig(partial: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public start(ctx: AudioContext, clickDestination: AudioNode, withCountIn = false): number {
    this.stop();
    this.ctx = ctx;
    this.clickDest = clickDestination;
    this.isRunning = true;

    const { beatsPerBar } = parseTimeSignature(this.config.timeSignature);
    this.countInStepsLeft = withCountIn ? Math.max(0, this.config.countInBars) * beatsPerBar : 0;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.currentLoopStartTime =
      this.nextNoteTime + this.countInStepsLeft * getSecondsPerBeat(this.config.bpm, this.config.timeSignature);

    this.timerId = window.setInterval(() => this.schedulerLoop(), this.lookaheadMs);
    return this.currentLoopStartTime;
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.countInStepsLeft = 0;
    this.currentStep = 0;
  }

  public get running(): boolean {
    return this.isRunning;
  }

  private schedulerLoop(): void {
    if (!this.isRunning || !this.ctx) return;

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
      this.scheduleCurrentStep(this.nextNoteTime);
      const secPerBeat = getSecondsPerBeat(this.config.bpm, this.config.timeSignature);
      this.nextNoteTime += secPerBeat;
    }
  }

  private scheduleCurrentStep(audioTime: number): void {
    if (!this.ctx || !this.clickDest) return;
    const { beatsPerBar } = parseTimeSignature(this.config.timeSignature);
    const totalBeats = getTotalLoopBeats(this.config.loopBars, this.config.timeSignature);

    if (this.countInStepsLeft > 0) {
      const remaining = this.countInStepsLeft;
      const beatIndex = (beatsPerBar - (remaining % beatsPerBar)) % beatsPerBar;
      this.playClick(this.ctx, this.clickDest, audioTime, beatIndex === 0 ? 'countin-accent' : 'countin');
      this.emitUiTick({
        bar: 0,
        beat: beatIndex + 1,
        step: -remaining,
        totalBeats,
        isCountIn: true,
        countInRemaining: remaining,
        loopStartTime: this.currentLoopStartTime,
        audioTime,
      });
      this.countInStepsLeft -= 1;
      if (this.countInStepsLeft === 0) {
        const nextBeatTime = audioTime + getSecondsPerBeat(this.config.bpm, this.config.timeSignature);
        this.currentLoopStartTime = nextBeatTime;
        const delayMs = Math.max(0, (nextBeatTime - this.ctx.currentTime) * 1000);
        window.setTimeout(() => {
          if (this.isRunning) {
            this.onCountInComplete?.(nextBeatTime);
          }
        }, delayMs);
      }
      return;
    }

    const { bar, beat, wrappedStep } = stepToBarBeat(
      this.currentStep,
      this.config.timeSignature,
      this.config.loopBars,
    );

    if (wrappedStep === 0) {
      this.currentLoopStartTime = audioTime;
      const delayMs = Math.max(0, (audioTime - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.isRunning) {
          this.onLoopBoundary?.(audioTime);
        }
      }, delayMs);
    }

    if (this.config.metronomeEnabled) {
      const accent = isAccentBeat(beat - 1, this.config.timeSignature);
      this.playClick(this.ctx, this.clickDest, audioTime, accent);
    }

    this.emitUiTick({
      bar,
      beat,
      step: wrappedStep,
      totalBeats,
      isCountIn: false,
      countInRemaining: 0,
      loopStartTime: this.currentLoopStartTime,
      audioTime,
    });

    this.currentStep = (wrappedStep + 1) % totalBeats;
  }

  private emitUiTick(event: SchedulerTickEvent): void {
    if (!this.ctx) return;
    const delayMs = Math.max(0, (event.audioTime - this.ctx.currentTime) * 1000);
    window.setTimeout(() => {
      if (this.isRunning) {
        this.onTick?.(event);
      }
    }, delayMs);
  }

  private playClick(
    ctx: AudioContext,
    destination: AudioNode,
    time: number,
    kind: 'downbeat' | 'secondary' | 'normal' | 'countin-accent' | 'countin',
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const isCountIn = kind.startsWith('countin');

    const freq =
      kind === 'countin-accent'
        ? 1400
        : kind === 'countin'
          ? 1000
          : kind === 'downbeat'
            ? 1120
            : kind === 'secondary'
              ? 880
              : 720;
    const peak =
      kind === 'countin-accent'
        ? 0.28
        : kind === 'downbeat'
          ? 0.22
          : isCountIn
            ? 0.18
            : 0.11;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, time + 0.035);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(time);
    osc.stop(time + 0.055);
  }
}
