/**
 * What the hero's own effects show on the floor: the light cone of a Prop-Tool, the ring of the
 * pole-cannon's full-circle hit, and a mark for every skill that acts later or for a while. Each has its
 * own shape and none carries the hazard stripes of an enemy attack. `calm` is reduced motion or reduced
 * flashing: nothing pulses, runs or flashes then.
 */

import { type ObservedSkillEffect, observeWorld } from '../../../sim/observations';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { arcSparks, FinisherArcs } from './finisherArcs';
import { PAL } from './fx-tuning';
import type { FlashLights } from './lights';
import type { Particles } from './particles';
import { viewTime } from './shared';
import type { Trails } from './trails';

type HeroEffect = Extract<SimEvent, { type: 'heroEffect' }>;
type Swing = Extract<SimEvent, { type: 'swing' }>;

/** Bright cones start at least this far apart (s), which stays below three flashes per second. */
const BRIGHT_GAP = 0.35;
/** Seconds a cone lives, and how long the calm one takes to rise. */
const BRIGHT_LIFE = 0.3;
const CALM_LIFE = 0.8;
const CALM_RISE = 0.3;
const CALM_PEAK = 0.4;
const CONE_COLOR = 0xfff0c8;
const LIFT = 0.04;
/** A mark fades over its last steps. */
const FADE_STEPS = 12;

interface Cone {
  readonly e: HeroEffect;
  readonly t0: number;
  readonly bright: boolean;
}

/** Brightness of a cone `age` seconds after its start, 0 to 1. */
export function coneLevel(age: number, bright: boolean): number {
  if (age < 0) return 0;
  if (bright) return Math.max(0, 1 - age / BRIGHT_LIFE);
  if (age < CALM_RISE) return (CALM_PEAK * age) / CALM_RISE;
  return CALM_PEAK * Math.max(0, 1 - (age - CALM_RISE) / (CALM_LIFE - CALM_RISE));
}

/** How a mark is drawn. The outline of a polygon lies at `rim` of its quad. */
const MARKS = {
  strike: { color: PAL.cyan, sides: 6, rim: 0.85 },
  reflect: { color: PAL.cyan, sides: -2, rim: 0.9 },
  zone: { color: PAL.ochre, sides: 0, rim: 0.85 },
  buff: { color: PAL.amber, sides: -5, rim: 0.9 },
} as const;

export class HeroMarks {
  private readonly spec = decalSpec();
  private readonly arcs = new FinisherArcs();
  private cones: Cone[] = [];
  private lastBright = Number.NEGATIVE_INFINITY;

  /** Cones on the floor right now. */
  get activeCones(): readonly Cone[] {
    return this.cones;
  }

  onSwing(e: Swing, trails: Pick<Trails, 'shock'>, time: number, calm: boolean): void {
    if (e.weapon === 'halberd' && e.arc >= Math.PI * 2 - 0.01)
      trails.shock('sonic', e.x, e.z, e.range, time, calm);
  }

  on(
    e: HeroEffect,
    trails: Pick<Trails, 'shock'>,
    particles: Pick<Particles, 'burst'>,
    lights: Pick<FlashLights, 'flash'>,
    amount: number,
    time: number,
    calm: boolean,
  ): void {
    if (e.effect === 'strobe') {
      const bright = !calm && time - this.lastBright >= BRIGHT_GAP;
      this.cones.push({ e, t0: time, bright });
      if (!bright) return;
      this.lastBright = time;
      const angle = e.angle ?? 0;
      lights.flash('strobe', e.x + Math.sin(angle) * 2, e.z + Math.cos(angle) * 2, time);
    } else if (e.effect === 'strike') {
      trails.shock('railStrike', e.x, e.z, e.radius, time, calm);
      if (calm) return;
      particles.burst('staticSparks', e.x, 0.6, e.z, 0, PAL.cyan, amount * 1.4);
      lights.flash('static', e.x, e.z, time);
    } else if (e.effect === 'arc') {
      this.arcs.add(e, time, calm);
      if (!calm) arcSparks(e, particles, amount);
    } else if (e.effect === 'return') {
      trails.shock('deflect', e.x, e.z, e.radius, time, calm);
      if (!calm) particles.burst('glint', e.x, 1, e.z, 0, PAL.cyan, amount * 0.5);
    }
  }

  update(sim: Sim, alpha: number, time: number, floor: DecalBatch, light: DecalBatch, calm: boolean): void {
    const frame = observeWorld(sim);
    const body = frame.players[0];
    if (body && frame.skillEffects.length > 0) {
      const { position: to, previous: from } = body;
      const hero = { x: from.x + (to.x - from.x) * alpha, z: from.z + (to.z - from.z) * alpha };
      for (const e of frame.skillEffects) this.mark(e, hero, alpha, floor, calm);
    }
    this.cones = this.cones.filter((c) => time - c.t0 < (c.bright ? BRIGHT_LIFE : CALM_LIFE));
    for (const c of this.cones) this.cone(c, time, floor, light);
    this.arcs.update(time, floor, light);
  }

  private mark(
    e: ObservedSkillEffect,
    hero: { x: number; z: number },
    alpha: number,
    floor: DecalBatch,
    calm: boolean,
  ): void {
    const s = this.spec;
    const look = MARKS[e.kind];
    const at = e.kind === 'reflect' || e.kind === 'buff' ? hero : e;
    const age = Math.min(e.total, e.age + alpha);
    const left = 1 - age / e.total;
    s.x = at.x;
    s.y = LIFT;
    s.z = at.z;
    // Outlines turn slowly in the shader. Turning the quad along keeps them still.
    s.angle = viewTime.value * 0.5;
    s.color.setHex(look.color);
    s.alpha = 0.85 * Math.min(1, (e.total - age) / FADE_STEPS + (e.kind === 'strike' ? 1 : 0));
    s.gain = 1;
    s.flash = 0;
    s.stripes = 0;
    s.shape = DECAL.polygon;
    s.sides = look.sides;
    s.inner = 0.07;
    s.sx = s.sz = e.radius / look.rim;
    floor.push(s);
    if (e.kind !== 'strike' && e.kind !== 'zone') return;
    // A strike closes in on its centre until it lands; a zone empties.
    s.shape = DECAL.disk;
    s.sx = s.sz = e.radius;
    s.fill = calm ? 1 : left;
    s.alpha *= 0.35;
    floor.push(s);
  }

  private cone(c: Cone, time: number, floor: DecalBatch, light: DecalBatch): void {
    const s = this.spec;
    const level = coneLevel(time - c.t0, c.bright);
    s.x = c.e.x;
    s.y = LIFT;
    s.z = c.e.z;
    s.angle = c.e.angle ?? 0;
    s.arc = c.e.arc ?? 1;
    s.sx = s.sz = c.e.radius;
    s.shape = DECAL.sector;
    s.color.setHex(CONE_COLOR);
    s.flash = 0;
    s.stripes = 0;
    // The outline also shows on white floors, where added light does not.
    s.fill = 0;
    s.gain = 1;
    s.alpha = level;
    floor.push(s);
    if (!c.bright) return;
    s.fill = 1;
    s.gain = 1.6;
    light.push(s);
  }

  clear(): void {
    this.arcs.clear();
    this.cones = [];
  }
}
