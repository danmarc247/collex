/**
 * The one table mapping simulation events to feel (skill game-feel): hit-stop steps, camera shake
 * and screen flash. Particles, decals and sounds answer the same events in their own modules; this
 * table holds only what the frame loop and the camera apply.
 *
 * | Event                        | Hit-stop | Shake | Flash               |
 * |------------------------------|----------|-------|---------------------|
 * | hit, trash                   | 0        | 0.08  | -                   |
 * | hit, crit or elite target    | 2        | 0.22  | -                   |
 * | hit, kill (trash)            | 0        | 0.16  | -                   |
 * | hit taken by the player      | 2        | 0.45  | crimson 0.28        |
 * | death of an elite            | 3        | 0.5   | white 0.12          |
 * | death of the understudy      | 4        | 0.85  | white 0.3           |
 * | explosion                    | 3        | 0.7   | amber 0.25          |
 * | static detonation            | 2        | 0.4   | blue 0.18           |
 * | player death                 | 4        | 0.9   | crimson 0.5         |
 * | dodge                        | 0        | 0.04  | -                   |
 * | shot (player)                | 0        | 0.1   | -                   |
 * | propBreak                    | 1        | 0.14  | -                   |
 * | exitOpen                     | 0        | 0.2   | cyan 0.12           |
 *
 * Values combine by maximum within one frame. With reduced motion, shake and flash are zero
 * (hit-stop stays: it pauses, it does not move the picture).
 */
import type { SimEvent } from '../../sim/events';

export interface Feedback {
  /** steps of hit-stop requested by events of this frame (0..4) */
  hitStop: number;
  /** camera shake impulse 0..1 */
  shake: number;
  /** screen flash 0..1 with colour */
  flash: { amount: number; color: number };
}

export interface FeedbackRow {
  hitStop: number;
  shake: number;
  flash: number;
  color: number;
}

const row = (hitStop: number, shake: number, flash = 0, color = 0xffffff): FeedbackRow => ({
  hitStop,
  shake,
  flash,
  color,
});

export const FEEDBACK = {
  hitTrash: row(0, 0.08),
  hitHeavy: row(2, 0.22),
  killTrash: row(0, 0.16),
  hurt: row(2, 0.45, 0.28, 0xd1123f),
  eliteDeath: row(3, 0.5, 0.12, 0xffffff),
  bossDeath: row(4, 0.85, 0.3, 0xffffff),
  explosion: row(3, 0.7, 0.25, 0xffb347),
  static: row(2, 0.4, 0.18, 0x3d8bff),
  playerDeath: row(4, 0.9, 0.5, 0xd1123f),
  dodge: row(0, 0.04),
  shot: row(0, 0.1),
  propBreak: row(1, 0.14),
  exitOpen: row(0, 0.2, 0.12, 0x18e0d0),
} as const satisfies Record<string, FeedbackRow>;

export const MAX_HIT_STOP = 4;

export interface FeedbackOptions {
  /** True when the entity is an elite enemy (hits on elites count as heavy). */
  isElite?(entity: number): boolean;
}

function apply(out: Feedback, r: FeedbackRow): void {
  if (r.hitStop > out.hitStop) out.hitStop = r.hitStop;
  if (r.shake > out.shake) out.shake = r.shake;
  if (r.flash > out.flash.amount) {
    out.flash.amount = r.flash;
    out.flash.color = r.color;
  }
}

function rowFor(e: SimEvent, opts: FeedbackOptions | undefined): FeedbackRow | null {
  switch (e.type) {
    case 'hit':
      if (e.player) return FEEDBACK.hurt;
      if (e.crit || opts?.isElite?.(e.target)) return FEEDBACK.hitHeavy;
      return e.killed ? FEEDBACK.killTrash : FEEDBACK.hitTrash;
    case 'death':
      if (e.kind === 'understudy') return FEEDBACK.bossDeath;
      return e.elite ? FEEDBACK.eliteDeath : null;
    case 'explosion':
      return FEEDBACK.explosion;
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
  const out: Feedback = { hitStop: 0, shake: 0, flash: { amount: 0, color: 0xffffff } };
  for (const e of events) {
    const r = rowFor(e, opts);
    if (r) apply(out, r);
  }
  out.hitStop = Math.min(MAX_HIT_STOP, out.hitStop);
  if (reducedMotion) {
    out.shake = 0;
    out.flash.amount = 0;
  }
  return out;
}
