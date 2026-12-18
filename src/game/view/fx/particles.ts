/**
 * CPU particle pool drawn through the two sprite batches. Structure-of-arrays, fixed capacity,
 * no allocation after construction. Particles integrate with gravity and drag on the view's dt;
 * paint droplets stop on the floor and fade (the floor paint itself is the environment's job).
 *
 * Emitters are named presets (fx-tuning.ts, PARTICLES) so effects are data, not code.
 */
import { PARTICLES, type ParticlePreset } from './fx-tuning';
import type { CameraBasis, CosmeticRng } from './shared';
import { SHAPE, type SpriteBatch } from './sprites';

const tmpColor = { r: 1, g: 1, b: 1 };
function hexToRgb(hex: number): { r: number; g: number; b: number } {
  // Linear-ish: square the sRGB value (cheap approximation, good enough for emissive tints).
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  tmpColor.r = r * r;
  tmpColor.g = g * g;
  tmpColor.b = b * b;
  return tmpColor;
}

export class Particles {
  readonly capacity: number;
  alive = 0;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  private age: Float32Array;
  private life: Float32Array;
  private size0: Float32Array;
  private size1: Float32Array;
  private cr: Float32Array;
  private cg: Float32Array;
  private cb: Float32Array;
  private a0: Float32Array;
  private grav: Float32Array;
  private drag: Float32Array;
  private shape: Uint8Array;
  private additive: Uint8Array;
  private stick: Uint8Array;
  private stretch: Float32Array;
  private hot: Float32Array;
  private seed: Float32Array;
  private rot: Float32Array;

  constructor(
    capacity: number,
    private readonly rng: CosmeticRng,
  ) {
    this.capacity = capacity;
    const f = () => new Float32Array(capacity);
    this.px = f();
    this.py = f();
    this.pz = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.age = f();
    this.life = f();
    this.size0 = f();
    this.size1 = f();
    this.cr = f();
    this.cg = f();
    this.cb = f();
    this.a0 = f();
    this.grav = f();
    this.drag = f();
    this.stretch = f();
    this.hot = f();
    this.seed = f();
    this.rot = f();
    this.shape = new Uint8Array(capacity);
    this.additive = new Uint8Array(capacity);
    this.stick = new Uint8Array(capacity);
  }

  /**
   * Emits `count` particles of a preset at (x, y, z), thrown around ground angle `angle` (radians,
   * atan2(dx, dz) convention) within `spread`. `color` overrides the preset colour when >= 0.
   */
  burst(
    name: keyof typeof PARTICLES,
    x: number,
    y: number,
    z: number,
    angle: number,
    color = -1,
    countMul = 1,
  ): void {
    const p: ParticlePreset = PARTICLES[name];
    const n = Math.max(1, Math.round(p.count * countMul));
    const c = hexToRgb(color >= 0 ? color : p.color);
    const r0 = c.r;
    const g0 = c.g;
    const b0 = c.b;
    for (let k = 0; k < n; k++) {
      if (this.alive >= this.capacity) return;
      const i = this.alive++;
      const a = angle + (this.rng.next() - 0.5) * p.spread;
      const sp = this.rng.range(p.speed[0], p.speed[1]);
      const up = this.rng.range(p.up[0], p.up[1]);
      this.px[i] = x + (this.rng.next() - 0.5) * p.jitter;
      this.py[i] = y + (this.rng.next() - 0.5) * p.jitter * 0.5;
      this.pz[i] = z + (this.rng.next() - 0.5) * p.jitter;
      this.vx[i] = Math.sin(a) * sp;
      this.vy[i] = up;
      this.vz[i] = Math.cos(a) * sp;
      this.age[i] = 0;
      this.life[i] = this.rng.range(p.life[0], p.life[1]);
      const s = this.rng.range(p.size[0], p.size[1]);
      this.size0[i] = s;
      this.size1[i] = s * p.grow;
      const v = 1 - p.colorJitter * this.rng.next();
      this.cr[i] = r0 * v;
      this.cg[i] = g0 * v;
      this.cb[i] = b0 * v;
      this.a0[i] = p.alpha;
      this.grav[i] = p.gravity;
      this.drag[i] = p.drag;
      this.shape[i] = p.shape;
      this.additive[i] = p.additive ? 1 : 0;
      this.stick[i] = p.stick ? 1 : 0;
      this.stretch[i] = p.stretch;
      this.hot[i] = p.hot;
      this.seed[i] = this.rng.next();
      this.rot[i] = this.rng.next() * Math.PI * 2;
    }
  }

  private kill(i: number): void {
    const j = --this.alive;
    if (i === j) return;
    this.px[i] = this.px[j] as number;
    this.py[i] = this.py[j] as number;
    this.pz[i] = this.pz[j] as number;
    this.vx[i] = this.vx[j] as number;
    this.vy[i] = this.vy[j] as number;
    this.vz[i] = this.vz[j] as number;
    this.age[i] = this.age[j] as number;
    this.life[i] = this.life[j] as number;
    this.size0[i] = this.size0[j] as number;
    this.size1[i] = this.size1[j] as number;
    this.cr[i] = this.cr[j] as number;
    this.cg[i] = this.cg[j] as number;
    this.cb[i] = this.cb[j] as number;
    this.a0[i] = this.a0[j] as number;
    this.grav[i] = this.grav[j] as number;
    this.drag[i] = this.drag[j] as number;
    this.shape[i] = this.shape[j] as number;
    this.additive[i] = this.additive[j] as number;
    this.stick[i] = this.stick[j] as number;
    this.stretch[i] = this.stretch[j] as number;
    this.hot[i] = this.hot[j] as number;
    this.seed[i] = this.seed[j] as number;
    this.rot[i] = this.rot[j] as number;
  }

  /** Integrates by dt seconds and writes every live particle into its batch. */
  update(dt: number, cam: CameraBasis, add: SpriteBatch, alpha: SpriteBatch): void {
    let i = 0;
    while (i < this.alive) {
      const age = (this.age[i] as number) + dt;
      const life = this.life[i] as number;
      if (age >= life) {
        this.kill(i);
        continue;
      }
      this.age[i] = age;
      const drag = Math.max(0, 1 - (this.drag[i] as number) * dt);
      let vx = (this.vx[i] as number) * drag;
      let vy = (this.vy[i] as number) * drag - (this.grav[i] as number) * dt;
      let vz = (this.vz[i] as number) * drag;
      const x = (this.px[i] as number) + vx * dt;
      let y = (this.py[i] as number) + vy * dt;
      const z = (this.pz[i] as number) + vz * dt;
      if (y < 0.02) {
        y = 0.02;
        if (this.stick[i]) {
          vx = 0;
          vy = 0;
          vz = 0;
        } else {
          vy = -vy * 0.3;
          vx *= 0.6;
          vz *= 0.6;
        }
      }
      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.vz[i] = vz;
      const t = age / life;
      const size = (this.size0[i] as number) + ((this.size1[i] as number) - (this.size0[i] as number)) * t;
      const fade = (this.a0[i] as number) * (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3);
      const batch = this.additive[i] ? add : alpha;
      const shape = this.shape[i] as number;
      const sp = Math.hypot(vx, vy, vz);
      const st = this.stretch[i] as number;
      if (st > 0 && sp > 0.5) {
        const inv = 1 / sp;
        batch.streak(
          cam,
          x,
          y,
          z,
          vx * inv,
          vy * inv,
          vz * inv,
          size + sp * st,
          size,
          this.cr[i] as number,
          this.cg[i] as number,
          this.cb[i] as number,
          fade,
          shape === SHAPE.drop && this.additive[i] ? SHAPE.streak : shape,
          this.seed[i] as number,
          this.hot[i] as number,
        );
      } else {
        batch.billboard(
          cam,
          x,
          y,
          z,
          size,
          this.rot[i] as number,
          this.cr[i] as number,
          this.cg[i] as number,
          this.cb[i] as number,
          fade,
          shape,
          this.seed[i] as number,
          this.hot[i] as number,
        );
      }
      i++;
    }
  }

  clear(): void {
    this.alive = 0;
  }
}
