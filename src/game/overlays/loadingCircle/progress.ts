/**
 * How full the loading circle is. Each step of the work gets the share of the circle that it took of the time
 * when it was last measured, so the number runs evenly. It never goes back, never jumps, and never passes the
 * end of a step that is not done.
 */
export interface LoadStep {
  readonly id: string;
  /** Usual duration in ms: the share of the circle. */
  readonly ms: number;
}

export interface LoadProgress {
  /** A step begins; all before it count as done. Unknown names are ignored. */
  begin(id: string): void;
  /** For a step whose parts are counted: 0 to 1. */
  part(done: number): void;
  /** All work is done: the number runs to 100. */
  finish(): void;
  /** Moves the number on by `dt` seconds and returns it, 0 to 100. */
  advance(dt: number): number;
  readonly full: boolean;
}

/** Per second: how fast the number closes a gap, and the most it may move. */
const EASE = 7;
const TOP_SPEED = 130;
/** Up to this share of its usual time a step runs evenly, then it slows down and waits. */
const EVEN = 0.75;

export function stepCurve(share: number): number {
  if (share <= EVEN) return Math.max(0, share);
  return 1 - (1 - EVEN) * Math.exp(-(share - EVEN) / (1 - EVEN));
}

export function createLoadProgress(steps: readonly LoadStep[]): LoadProgress {
  const total = steps.reduce((sum, s) => sum + s.ms, 0) || 1;
  let from = 0;
  let to = 0;
  let ms = 1;
  let spent = 0;
  let counted: number | null = null;
  let finishing = false;
  let shown = 0;
  return {
    begin(id) {
      const at = steps.findIndex((s) => s.id === id);
      const step = steps[at];
      if (!step) return;
      const before = steps.slice(0, at).reduce((sum, s) => sum + s.ms, 0);
      const start = (before / total) * 100;
      if (start < from) return;
      from = start;
      to = ((before + step.ms) / total) * 100;
      ms = Math.max(1, step.ms);
      spent = 0;
      counted = null;
    },
    part(done) {
      counted = Math.max(counted ?? 0, Math.min(1, done));
    },
    finish() {
      finishing = true;
    },
    advance(dt) {
      spent += dt * 1000;
      const goal = finishing ? 100 : from + (to - from) * (counted ?? stepCurve(spent / ms));
      const gap = goal - shown;
      // Once the first frame is ready, stop easing towards a moving estimate.
      // Keep the remaining sweep below three points per 60 Hz frame.
      if (finishing) shown += Math.min(gap, 165 * dt);
      else if (gap > 0) shown += Math.min(gap, gap * (1 - Math.exp(-dt * EASE)) + dt * 8, TOP_SPEED * dt);
      if (!finishing) shown = Math.min(shown, 99);
      return shown;
    },
    get full() {
      return finishing && shown >= 99.9;
    },
  };
}

const KEY = 'collex:load-times';

/** The steps with the times of the last load on this device. */
export function rememberedSteps(plan: string, steps: readonly LoadStep[]): LoadStep[] {
  let known: Record<string, unknown> = {};
  try {
    known = JSON.parse(globalThis.window?.localStorage?.getItem(`${KEY}:${plan}`) ?? '{}') ?? {};
  } catch {
    // Storage is off or damaged: the measured defaults stay.
  }
  return steps.map((step) => {
    const ms = known[step.id];
    return typeof ms === 'number' && Number.isFinite(ms) && ms >= 0
      ? { id: step.id, ms: Math.max(20, Math.min(60_000, ms)) }
      : step;
  });
}

export function rememberTimes(plan: string, times: Readonly<Record<string, number>>): void {
  try {
    globalThis.window?.localStorage?.setItem(`${KEY}:${plan}`, JSON.stringify(times));
  } catch {
    // Only the evenness of the next load depends on it.
  }
}
