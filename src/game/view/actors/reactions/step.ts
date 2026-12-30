/** The step that a heavy blow forces: the far foot is thrown along the blow, planted hard, and pulled back later. */

/** Steps until the foot is planted, until it leaves again, and until it stands where it was. */
const PLANTS = 5;
const STAYS = 17;
const BACK = 23;
const LIFT = 0.13;

export class StaggerStep {
  /** Offset of the foot and of the hips in skeleton units: to the left, up, ahead. */
  readonly foot = { left: 0, up: 0, ahead: 0 };
  readonly hips = { left: 0, ahead: 0 };
  /** 0 right, 1 left. */
  leg: 0 | 1 = 0;
  private t = -1;
  private left = 0;
  private ahead = 0;

  get active(): boolean {
    return this.t >= 0;
  }

  /** `left`, `ahead`: way of the blow, `far`: length of the step. A step that is under way is finished first. */
  begin(left: number, ahead: number, far: number): void {
    if (this.active || far <= 0) return;
    this.t = 0;
    this.left = left * far;
    this.ahead = ahead * far;
    // The foot on the lee side goes, so that the legs never cross.
    this.leg = left > 0.2 ? 1 : left < -0.2 ? 0 : this.leg ? 0 : 1;
  }

  advance(steps: number): void {
    if (!this.active) return;
    this.t += steps;
    const { t } = this;
    if (t >= BACK) {
      this.stop();
      return;
    }
    const goes = Math.min(1, t / PLANTS);
    const back = Math.max(0, (t - STAYS) / (BACK - STAYS));
    const k = t < STAYS ? 1 - (1 - goes) ** 2 : 1 - back * back;
    const air = t < STAYS ? goes : back;
    this.foot.left = this.left * k;
    this.foot.ahead = this.ahead * k;
    this.foot.up = air < 1 ? LIFT * 4 * air * (1 - air) : 0;
    this.hips.left = this.left * k * 0.55;
    this.hips.ahead = this.ahead * k * 0.55;
  }

  stop(): void {
    this.t = -1;
    this.foot.left = this.foot.up = this.foot.ahead = this.hips.left = this.hips.ahead = 0;
  }
}
