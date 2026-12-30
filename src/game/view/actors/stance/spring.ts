/** Finds back into a pose with weight: each part on a spring of its own, so that hips, chest, head and arms arrive in turn. */
import { blank, INDEX, PARTS, type PerPart, type Pose } from './pose';

const STEP = 1 / 60;
/** Longer than this (s) it is simply there: a figure that was far away. */
const LONG = 0.4;
/** Per part, for the step that is being made: pull of the goal, and what the damping leaves of the speed. */
const pull = new Float64Array(PARTS.length);
const keep = new Float64Array(PARTS.length);

export class PoseSpring {
  private readonly speed = blank().fill(0);

  /** After a pose that was set by its step, not by the spring. */
  still(): void {
    this.speed.fill(0);
  }

  /** `rate`: how fast it answers, per part. `damp`: 1 without overshoot, less swings past. */
  update(held: Pose, goal: Pose, dt: number, rate: PerPart, damp: number): void {
    const { speed } = this;
    if (dt > LONG) {
      held.set(goal);
      speed.fill(0);
      return;
    }
    // Whole steps and the rest: the same course at every frame rate, nearly.
    for (let left = dt; left > 1e-6; left -= STEP) {
      const h = Math.min(STEP, left);
      for (let k = 0; k < PARTS.length; k++) {
        const w = rate[PARTS[k] as keyof PerPart];
        pull[k] = w * w * h;
        keep[k] = 1 / (1 + 2 * damp * w * h + w * w * h * h);
      }
      for (let i = 0; i < held.length; i++) {
        const k = INDEX[i] as number;
        const next =
          ((speed[i] as number) + (pull[k] as number) * ((goal[i] as number) - (held[i] as number))) *
          (keep[k] as number);
        speed[i] = next;
        held[i] = (held[i] as number) + next * h;
      }
    }
  }
}
