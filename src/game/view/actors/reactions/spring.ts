/**
 * Damped springs solved exactly, so they are stable at any frame time and end in the same place at 20 or 144
 * frames a second. One `Spring` holds the numbers of a kind of spring; the state (place, speed) lies in arrays
 * of the caller. Allocates nothing after construction.
 */
export class Spring {
  private readonly w: number;
  private readonly decay: number;
  private readonly wd: number;
  private dt = Number.NaN;
  /** place' = a place + b speed, speed' = c place + d speed. */
  private a = 1;
  private b = 0;
  private c = 0;
  private d = 1;

  /** `hz`: swings a second. `damping` below 1 overshoots; 1 and more is cut off just below it. */
  constructor(
    readonly hz: number,
    readonly damping: number,
  ) {
    const z = Math.min(0.999, Math.max(0, damping));
    this.w = hz * Math.PI * 2;
    this.decay = z * this.w;
    this.wd = this.w * Math.sqrt(1 - z * z);
  }

  /** Sets the time that the next calls advance by. Costs nothing while it stays the same. */
  step(dt: number): this {
    if (dt === this.dt) return this;
    this.dt = dt;
    const e = Math.exp(-this.decay * dt);
    const c = Math.cos(this.wd * dt);
    const s = Math.sin(this.wd * dt) / this.wd;
    this.a = e * (c + this.decay * s);
    this.b = e * s;
    this.c = -e * this.w * this.w * s;
    this.d = e * (c - this.decay * s);
    return this;
  }

  /** Back to rest at 0. `at` holds the place, `at + 1` the speed. */
  settle(state: Float64Array, at: number): void {
    const x = state[at] as number;
    const v = state[at + 1] as number;
    state[at] = this.a * x + this.b * v;
    state[at + 1] = this.c * x + this.d * v;
  }

  /**
   * Tips that hang on a body which moves at `speeds`, one number for each of the `count` pairs from `at` on. A pair
   * holds how far the tip is off its place and its speed in the world. The air slows it, so it trails a body in
   * motion and swings through when that stops. The speeds come in an array, because loose numbers would be boxed.
   */
  trail(state: Float64Array, at: number, count: number, speeds: Float64Array): void {
    const { a, b, c, d } = this;
    const slows = (2 * this.decay) / (this.w * this.w);
    for (let i = 0; i < count; i++) {
      const speed = speeds[i] as number;
      const behind = slows * speed;
      const x = (state[at + i * 2] as number) + behind;
      const v = (state[at + i * 2 + 1] as number) - speed;
      state[at + i * 2] = a * x + b * v - behind;
      state[at + i * 2 + 1] = c * x + d * v + speed;
    }
  }
}
