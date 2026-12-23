/**
 * The hero leans into turns and into acceleration, and back when stopping. View only.
 * The lean follows the difference between the velocity and a slower copy of it: that difference is
 * large while the velocity changes and zero at any steady speed. openspec: hero-movement-and-locomotion-feel.
 */
export const HERO_LEAN = {
  /** Seconds the slow copy of the velocity trails behind. */
  trail: 0.16,
  /** Seconds in which the body follows the wanted lean. */
  follow: 0.07,
  /** Radians per m/s of difference. */
  perSpeed: 0.02,
  /** Largest lean in any direction, radians (about 5 degrees). */
  max: 0.085,
} as const;

export class HeroLean {
  /** Rotation about the figure's side axis: positive leans forward. */
  pitch = 0;
  /** Rotation about its forward axis: negative leans to its +x side. */
  roll = 0;
  private slowX = 0;
  private slowZ = 0;

  /** `facing` is the yaw the figure is drawn with. `upright` when a clip moves the whole body itself. */
  follow(vx: number, vz: number, facing: number, dt: number, upright: boolean): void {
    const lag = Math.exp(-dt / HERO_LEAN.trail);
    this.slowX = vx + (this.slowX - vx) * lag;
    this.slowZ = vz + (this.slowZ - vz) * lag;
    let pitch = 0;
    let roll = 0;
    if (!upright) {
      const dx = vx - this.slowX;
      const dz = vz - this.slowZ;
      const size = Math.hypot(dx, dz) * HERO_LEAN.perSpeed;
      const k = size > HERO_LEAN.max ? (HERO_LEAN.perSpeed * HERO_LEAN.max) / size : HERO_LEAN.perSpeed;
      const sin = Math.sin(facing);
      const cos = Math.cos(facing);
      pitch = (dx * sin + dz * cos) * k;
      roll = -(dx * cos - dz * sin) * k;
    }
    const stay = Math.exp(-dt / HERO_LEAN.follow);
    this.pitch = pitch + (this.pitch - pitch) * stay;
    this.roll = roll + (this.roll - roll) * stay;
  }

  /** Reduced motion: no lean at all, at once. */
  rest(): void {
    this.pitch = 0;
    this.roll = 0;
  }
}
