/**
 * The spark of a melee finisher: a thin zigzag at chest height from the struck enemy to its neighbour.
 * Calm (reduced motion or reduced flashing): one straight line that only fades. Spec: tactical-combat.
 */
import type { SimEvent } from '../../../sim/world/events';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { PAL } from './fx-tuning';
import type { Particles } from './particles';

type HeroEffect = Extract<SimEvent, { type: 'heroEffect' }>;

const HEIGHT = 1;
const HALF_WIDTH = 0.05;
const LIFE = 0.22;
const CALM_LIFE = 0.5;
/** Sideways offset (m) at each inner corner. Every other spark is mirrored. */
const CORNERS = [0.28, -0.2, 0.24, -0.3];

interface Arc {
  readonly from: { readonly x: number; readonly z: number };
  readonly to: { readonly x: number; readonly z: number };
  readonly t0: number;
  readonly calm: boolean;
  readonly side: 1 | -1;
}

export class FinisherArcs {
  private readonly spec = decalSpec();
  private arcs: Arc[] = [];
  private side: 1 | -1 = 1;

  add(e: HeroEffect, time: number, calm: boolean): void {
    if (!e.line) return;
    this.side = this.side === 1 ? -1 : 1;
    this.arcs.push({ from: { x: e.x, z: e.z }, to: e.line, t0: time, calm, side: this.side });
  }

  update(time: number, floor: DecalBatch, light: DecalBatch): void {
    if (this.arcs.length === 0) return;
    this.arcs = this.arcs.filter((a) => time - a.t0 < (a.calm ? CALM_LIFE : LIFE));
    for (const a of this.arcs) this.draw(a, (time - a.t0) / (a.calm ? CALM_LIFE : LIFE), floor, light);
  }

  clear(): void {
    this.arcs = [];
  }

  private draw(a: Arc, age: number, floor: DecalBatch, light: DecalBatch): void {
    const dx = a.to.x - a.from.x;
    const dz = a.to.z - a.from.z;
    const length = Math.hypot(dx, dz) || 1;
    const corners = a.calm ? [] : CORNERS;
    let { x, z } = a.from;
    for (let i = 0; i <= corners.length; i++) {
      const share = (i + 1) / (corners.length + 1);
      const off = (corners[i] ?? 0) * a.side;
      const nx = a.from.x + dx * share - (dz / length) * off;
      const nz = a.from.z + dz * share + (dx / length) * off;
      this.piece(x, z, nx, nz, 1 - Math.max(0, age), floor, a.calm ? null : light);
      x = nx;
      z = nz;
    }
  }

  private piece(
    x: number,
    z: number,
    nx: number,
    nz: number,
    alpha: number,
    floor: DecalBatch,
    light: DecalBatch | null,
  ): void {
    const s = this.spec;
    s.shape = DECAL.line;
    s.x = (x + nx) / 2;
    s.y = HEIGHT;
    s.z = (z + nz) / 2;
    s.angle = Math.atan2(nx - x, nz - z);
    s.sx = HALF_WIDTH;
    s.sz = Math.hypot(nx - x, nz - z) / 2;
    s.color.setHex(PAL.blue);
    s.fill = 1;
    s.flash = 0;
    s.stripes = 0;
    s.sides = 0;
    s.gain = 1;
    s.alpha = alpha;
    // Added light does not show on white floors, so the line itself is drawn too.
    floor.push(s);
    if (!light) return;
    s.gain = 3;
    light.push(s);
  }
}

/** A few sparks where the arc lands. */
export function arcSparks(e: HeroEffect, particles: Pick<Particles, 'burst'>, amount: number): void {
  if (e.line) particles.burst('staticSparks', e.line.x, HEIGHT, e.line.z, 0, PAL.blue, amount * 0.6);
}
