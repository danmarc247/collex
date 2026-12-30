/**
 * What a fight leaves on the floor: casings where shots were fired, chips, cracks and scorch marks where they
 * landed, burns under explosions. Drawing only; nothing here reaches the simulation.
 *
 * Traces stay until newer ones need their place or the level ends. Their number is limited per quality tier, and
 * they are written into the shared batch of ground marks after everything else: a full batch drops traces, never
 * a warning. The batch draws later marks on top, so a trace that lies under a warning is taken away for as long.
 */
import type { TierName } from '../../../../engine/quality';
import { WEAPON_CLASSES, type WeaponClass } from '../../../../shared/worldVocab';
import type { SimEvent } from '../../../../sim/world/events';
import { type NavGrid, walkable } from '../../../../sim/world/nav';
import type { Sim } from '../../../../sim/world/sim';
import { resolveTileset } from '../../level/tilesets';
import { type DecalBatch, decalSpec } from '../decals';
import { PropScuffs } from '../propScuffs';
import { CosmeticRng } from '../shared';
import {
  BURN,
  TRACE_BUDGET,
  TRACE_LOOKS,
  type TraceKind,
  tracePaint,
  WEAPON_TRACES,
} from './traceTable.data';
import { underWarning } from './underWarning';

/** Just above the floor and its paint, below every other mark. */
const LIFT = 0.018;
/** The last traces before their place is taken fade in this many steps. */
const FADE_OUT = 6;
/** Seconds a trace takes to give way to a warning, and to come back. */
const GIVE_WAY = 0.12;
/** Share of a mark that must lie on open floor. */
const FOOTING = 0.7;
const SEEDS = 97;

interface Trace {
  kind: TraceKind;
  x: number;
  z: number;
  angle: number;
  /** 1 is the size in the table; near a wall a mark is half as large. */
  size: number;
  pieces: number;
  seed: number;
  /** 0 under a warning, 1 in the open. */
  shown: number;
}

const isWeapon = (id: string): id is WeaponClass => (WEAPON_CLASSES as readonly string[]).includes(id);

export class FightTraces {
  readonly scuffs = new PropScuffs();
  /** Oldest first. */
  private readonly list: Trace[] = [];
  private readonly budget: number;
  private readonly rng = new CosmeticRng(23);
  private readonly decal = decalSpec();
  private paint = tracePaint('corroded_noir');
  private level: Sim['level'] | null = null;
  private nav: NavGrid | null = null;
  private weapon: WeaponClass | null = null;
  private time = 0;

  constructor(tier: TierName) {
    this.budget = TRACE_BUDGET[tier];
  }

  get count(): number {
    return this.list.length;
  }

  kinds(): TraceKind[] {
    return this.list.map((t) => t.kind);
  }

  on(e: SimEvent, hero: { x: number; z: number }): void {
    if (this.budget === 0) return;
    const { rng } = this;
    if (e.type === 'swing' || e.type === 'shot') {
      if (isWeapon(e.weapon)) this.weapon = e.weapon;
      const kind = this.weapon && WEAPON_TRACES[this.weapon].fired;
      if (e.type === 'swing' || !kind) return;
      // Thrown out to the right and a little back.
      const side = e.angle - Math.PI / 2 - rng.range(0, 0.7);
      const far = rng.range(0.55, 1.15);
      this.leave(kind, e.x + Math.sin(side) * far, e.z + Math.cos(side) * far, rng.next() * Math.PI * 2);
    } else if (e.type === 'hit') {
      if (e.player || e.environment || !this.weapon) return;
      const { struck, killed } = WEAPON_TRACES[this.weapon];
      this.land(struck, e, hero);
      if (e.killed && killed !== struck) this.land(killed, e, hero);
    } else if (e.type === 'explosion') {
      const size = Math.min(BURN.most, Math.max(BURN.least, e.radius * BURN.share));
      this.leave('burn', e.x, e.z, rng.next() * Math.PI * 2, size);
    }
  }

  /** Between `begin` and `end` of the batch, after every other mark. */
  update(sim: Sim, time: number, batch: DecalBatch): void {
    this.scuffs.update(time, batch);
    if (sim.level !== this.level) {
      this.level = sim.level;
      if (sim.level) this.paint = tracePaint(resolveTileset(sim.level).id);
    }
    this.nav = sim.nav;
    const step = Math.min(1, Math.max(0, time - this.time) / GIVE_WAY);
    this.time = time;
    const d = this.decal;
    const fading = this.list.length - (this.budget - FADE_OUT);
    // The newest first: if places run out, the oldest are missing.
    for (let i = this.list.length - 1; i >= 0; i--) {
      const t = this.list[i] as Trace;
      const look = TRACE_LOOKS[t.kind];
      const sx = look.half[0] * t.size;
      const sz = look.half[1] * t.size;
      const hidden = underWarning(batch, t.x, t.z, Math.max(sx, sz));
      t.shown = Math.min(1, Math.max(0, t.shown + (hidden ? -step : step)));
      if (t.shown === 0) continue;
      d.x = t.x;
      d.y = LIFT;
      d.z = t.z;
      d.angle = t.angle;
      d.sx = sx;
      d.sz = sz;
      d.shape = look.shape;
      d.color = this.paint[look.part];
      d.alpha = look.alpha * t.shown * Math.min(1, (i + 1) / (Math.max(0, fading) + 1));
      d.fill = t.pieces / look.most;
      d.arc = t.seed;
      d.sides = sx;
      d.inner = look.form;
      batch.push(d);
    }
  }

  clear(): void {
    this.list.length = 0;
    this.nav = null;
    this.scuffs.clear();
  }

  /** On the floor behind the target, seen from the hero. */
  private land(kind: TraceKind, at: { x: number; z: number }, hero: { x: number; z: number }): void {
    const { rng } = this;
    const away = Math.atan2(at.x - hero.x, at.z - hero.z);
    const far = rng.range(0.3, 0.6);
    // A round scrapes along its way.
    const turn = rng.range(-0.15, 0.15);
    this.leave(kind, at.x + Math.sin(away) * far, at.z + Math.cos(away) * far, away + turn);
  }

  private leave(kind: TraceKind, x: number, z: number, angle: number, size = 1): void {
    const look = TRACE_LOOKS[kind];
    const near = this.list.find((t) => t.kind === kind && Math.hypot(t.x - x, t.z - z) < look.gather);
    if (near) {
      near.pieces = Math.min(look.most, near.pieces + 1);
      return;
    }
    const reach = Math.max(...look.half) * FOOTING;
    const fit = this.open(x, z, reach * size) ? size : this.open(x, z, (reach * size) / 2) ? size / 2 : 0;
    if (fit === 0) return;
    // The place of the oldest is used again.
    const t = (this.list.length >= this.budget && this.list.shift()) || ({} as Trace);
    t.kind = kind;
    t.x = x;
    t.z = z;
    t.angle = angle;
    t.size = fit;
    t.pieces = look.first;
    t.seed = Math.floor(this.rng.next() * SEEDS);
    t.shown = 1;
    this.list.push(t);
  }

  private open(x: number, z: number, reach: number): boolean {
    const { nav } = this;
    if (!nav || !walkable(nav, x, z)) return false;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      if (!walkable(nav, x + Math.sin(a) * reach, z + Math.cos(a) * reach)) return false;
    }
    return true;
  }
}
