/** Event feedback, before the screen flash safety limiter. */
import type { SimEvent } from '../../sim/world/events';

export interface Feedback {
  /** steps of hit-stop requested by events of this frame (0..4) */
  hitStop: number;
  /** camera shake impulse 0..1 */
  shake: number;
  pulse: number;
  /** screen flash 0..1 with colour */
  flash: { amount: number; color: number };
}

export interface FeedbackRow {
  hitStop: number;
  shake: number;
  pulse: number;
  flash: number;
  color: number;
}

const row = (hitStop: number, shake: number, flash = 0, color = 0xffffff, pulse = 0): FeedbackRow => ({
  hitStop,
  shake,
  flash,
  color,
  pulse,
});

export const FEEDBACK = {
  stim: row(0, 0, 0.2, 0x22e89a, 0.35),
  hitTrash: row(0, 0.08),
  hitHeavy: row(2, 0.22, 0, 0xffffff, 0.35),
  killTrash: row(0, 0.16),
  hurt: row(2, 0.35, 0.25, 0xd1123f, 0.6),
  eliteDeath: row(3, 0.5, 0.12, 0xffffff),
  bossDeath: row(4, 0.85, 0.3, 0xffffff),
  explosion: row(3, 0.6, 0.22, 0xffb347),
  static: row(2, 0.4, 0.18, 0x3d8bff),
  playerDeath: row(4, 0.9, 0.5, 0xd1123f),
  dodge: row(0, 0.04),
  shot: row(0, 0.1),
  propBreak: row(0, 0.12),
  exitOpen: row(0, 0.2, 0.12, 0x18e0d0),
} as const satisfies Record<string, FeedbackRow>;

export const MAX_HIT_STOP = 4;

export interface FeedbackOptions {
  shakeScale?: number;
  flashScale?: number;
  isElite?(entity: number): boolean;
}

function apply(out: Feedback, r: FeedbackRow): void {
  if (r.hitStop > out.hitStop) out.hitStop = r.hitStop;
  out.pulse = Math.max(r.pulse, out.pulse);
  if (r.shake > out.shake) out.shake = r.shake;
  if (r.flash > out.flash.amount) {
    out.flash.amount = r.flash;
    out.flash.color = r.color;
  }
}

function rowFor(e: SimEvent, opts: FeedbackOptions | undefined): FeedbackRow | null {
  switch (e.type) {
    case 'stim':
      return FEEDBACK.stim;
    case 'hit':
      if (e.player) return FEEDBACK.hurt;
      if (e.crit || opts?.isElite?.(e.target)) return FEEDBACK.hitHeavy;
      return e.killed ? FEEDBACK.killTrash : FEEDBACK.hitTrash;
    case 'death':
      if (e.kind === 'understudy') return FEEDBACK.bossDeath;
      return e.elite ? FEEDBACK.eliteDeath : null;
    case 'explosion':
      return e.contained ? { ...FEEDBACK.explosion, flash: 0 } : FEEDBACK.explosion;
    case 'static':
      return FEEDBACK.static;
    case 'playerDeath':
      return FEEDBACK.playerDeath;
    case 'dodge':
      return FEEDBACK.dodge;
    case 'shot':
      return FEEDBACK.shot;
    case 'propBreak':
      return FEEDBACK.propBreak;
    case 'exitOpen':
      return FEEDBACK.exitOpen;
    default:
      return null;
  }
}

export function feedbackFor(
  events: readonly SimEvent[],
  reducedMotion: boolean,
  opts?: FeedbackOptions,
): Feedback {
  const out: Feedback = { hitStop: 0, shake: 0, pulse: 0, flash: { amount: 0, color: 0xffffff } };
  for (const e of events) {
    const r = rowFor(e, opts);
    if (r) apply(out, r);
  }
  out.hitStop = Math.min(MAX_HIT_STOP, out.hitStop);
  out.shake = Math.min(1, out.shake * unit(opts?.shakeScale));
  out.flash.amount *= unit(opts?.flashScale);
  if (reducedMotion) {
    out.hitStop = 0;
    out.shake = 0;
    out.flash.amount = Math.min(0.15, out.flash.amount);
  }
  return out;
}

function unit(value = 1): number {
  return Math.max(0, Math.min(value, 1));
}

interface FreezeState {
  remaining: number;
  refractory: number;
}

/** Consume elapsed render time in 60 Hz units before applying the new frame's request. */
export function applyFeedback(
  state: FreezeState,
  fb: Feedback,
  opts: { elapsedSteps: number; reducedMotion?: boolean },
): FreezeState & Omit<Feedback, 'hitStop'> {
  const { shake, flash, pulse } = fb;
  if (opts.reducedMotion)
    return {
      remaining: 0,
      refractory: 0,
      shake: 0,
      flash: { ...flash, amount: Math.min(0.15, flash.amount) },
      pulse,
    };
  const elapsed = Math.max(0, opts.elapsedSteps);
  const left = Math.max(0, state.remaining - elapsed);
  const cooldown = state.remaining > 0 ? 6 : state.refractory;
  const refractory = left > 0 ? 0 : Math.max(0, cooldown - (elapsed - state.remaining));
  const request = refractory > 0 && fb.hitStop <= 2 ? 0 : fb.hitStop;
  const remaining = Math.min(MAX_HIT_STOP, Math.max(left, request));
  return { remaining, refractory: remaining > 0 ? 0 : refractory, shake, flash, pulse };
}
