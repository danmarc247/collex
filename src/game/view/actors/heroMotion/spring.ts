/** Springs in whole steps, so that they take the same course at any frame rate, nearly. */
import { PART_OF, type PerPart, type Pose, SIZE } from './pose';

const STEP = 1 / 60;
/** Longer than this (s) nothing swings: the figure was away. */
const LONG = 0.25;

/** One number on a spring. `rate`: how fast it answers (1/s). `damp`: 1 without overshoot. */
export class Spring {
  value = 0;
  speed = 0;
  constructor(
    private readonly rate: number,
    private readonly damp: number,
  ) {}
  to(goal: number, dt: number): number {
    if (dt > LONG) {
      this.rest(goal);
      return goal;
    }
    for (let left = dt; left > 1e-6; left -= STEP) {
      const h = Math.min(STEP, left);
      const k = this.rate * this.rate * h;
      this.speed = (this.speed + k * (goal - this.value)) / (1 + 2 * this.damp * this.rate * h + k * h);
      this.value += this.speed * h;
    }
    return this.value;
  }
  rest(at = 0): void {
    this.value = at;
    this.speed = 0;
  }
}

/** A pose on springs: every part finds back at its own pace. */
export class PoseSpring {
  private readonly speed = new Float64Array(SIZE);
  still(): void {
    this.speed.fill(0);
  }
  to(held: Pose, goal: Pose, dt: number, rate: PerPart, damp: PerPart): void {
    if (dt > LONG) {
      held.set(goal);
      this.still();
      return;
    }
    for (let left = dt; left > 1e-6; left -= STEP) {
      const h = Math.min(STEP, left);
      for (let i = 0; i < SIZE; i++) {
        const part = PART_OF[i] as keyof PerPart;
        const w = rate[part];
        const k = w * w * h;
        const v =
          ((this.speed[i] as number) + k * ((goal[i] as number) - (held[i] as number))) /
          (1 + 2 * damp[part] * w * h + k * h);
        this.speed[i] = v;
        held[i] = (held[i] as number) + v * h;
      }
    }
  }
}
