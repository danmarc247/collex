/**
 * Floor marks of the operator on the line. They tell a direction or a caster and hurt nobody, so none has
 * hazard stripes. Shapes tell the calls apart: chevrons for a way, crossed corners round a group, a ring
 * with four ticks round a caster.
 */
import { observeWorld } from '../../../sim/observations';
import { type PartnerCall, readPartnerCall } from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';
import { DECAL, type DecalBatch, decalSpec } from './decals';

const LOOK = {
  lift: 0.034,
  color: 0x8fdcff,
  alpha: 0.9,
  width: 0.07,
  /** Chevrons from the hero outward: distance of the first, gap, number, arm length, opening. */
  way: { from: 1.3, gap: 0.55, count: 3, arm: 0.34, open: 0.7, drift: 0.9 },
  group: { half: 1.1, corner: 0.36 },
  caster: { radius: 1.5, tick: 0.3 },
} as const;

type Spot = { readonly x: number; readonly z: number };

export class PartnerMarks {
  /** Reduced motion or reduced flashing: the chevrons stand still. */
  calm = false;
  private readonly spec = decalSpec();

  update(sim: Sim, alpha: number, time: number, batch: DecalBatch): void {
    const call = readPartnerCall(sim);
    if (!call) return;
    const hero = heroAt(observeWorld(sim), alpha);
    if (!hero) return;
    this.spec.y = LOOK.lift;
    this.spec.color.setHex(LOOK.color);
    this.spec.alpha = LOOK.alpha;
    if (call.kind === 'cast') this.caster(call, batch);
    else {
      this.way(hero, call, time, batch);
      if (call.kind === 'flank') this.corners(call, batch);
    }
  }

  private way(hero: Spot, call: PartnerCall, time: number, batch: DecalBatch): void {
    const { from, gap, count, arm, open, drift } = LOOK.way;
    const angle = Math.atan2(call.x - hero.x, call.z - hero.z);
    const shift = this.calm ? 0 : (time * drift) % gap;
    for (let i = 0; i < count; i++) {
      const d = from + i * gap + shift;
      const tip = { x: hero.x + Math.sin(angle) * d, z: hero.z + Math.cos(angle) * d };
      for (const side of [-1, 1]) {
        // each arm runs back from the tip
        const back = angle + Math.PI + side * open;
        const at = { x: tip.x + (Math.sin(back) * arm) / 2, z: tip.z + (Math.cos(back) * arm) / 2 };
        this.line(at, back, arm / 2, batch);
      }
    }
  }

  private corners(at: Spot, batch: DecalBatch): void {
    const { half, corner } = LOOK.group;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        this.line(
          { x: at.x + sx * (half - corner / 2), z: at.z + sz * half },
          Math.PI / 2,
          corner / 2,
          batch,
        );
        this.line({ x: at.x + sx * half, z: at.z + sz * (half - corner / 2) }, 0, corner / 2, batch);
      }
  }

  private caster(at: Spot, batch: DecalBatch): void {
    const { radius, tick } = LOOK.caster;
    const s = this.spec;
    s.shape = DECAL.ring;
    s.fill = 0.9;
    s.inner = 0.06;
    this.place(at, radius, radius, 0);
    batch.push(s);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const d = radius + tick / 2;
      this.line({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d }, a, tick / 2, batch);
    }
  }

  private place(at: Spot, sx: number, sz: number, angle: number): void {
    Object.assign(this.spec, { x: at.x, z: at.z, sx, sz, angle });
  }

  private line(at: Spot, angle: number, halfLength: number, batch: DecalBatch): void {
    this.spec.shape = DECAL.line;
    this.spec.fill = 1;
    this.place(at, LOOK.width, halfLength, angle);
    batch.push(this.spec);
  }
}

function heroAt({ players }: ReturnType<typeof observeWorld>, alpha: number): Spot | null {
  const hero = players[0];
  if (!hero) return null;
  const { previous, position } = hero;
  return {
    x: previous.x + (position.x - previous.x) * alpha,
    z: previous.z + (position.z - previous.z) * alpha,
  };
}
