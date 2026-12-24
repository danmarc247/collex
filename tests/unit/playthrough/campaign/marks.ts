/** What a person sees on the ground: marked attacks of enemies and bosses, and the nearest way out. */
import type { Entity } from 'koota';
import {
  getActiveLiveBossTelegraphs,
  isPointInBossAttack,
} from '../../../../src/sim/systems/bossChoreography';
import { UNOWNED_MARK } from '../../../../src/sim/systems/deathBlasts';
import { cellAt, lineOfSight } from '../../../../src/sim/world/nav';
import type { Sim } from '../../../../src/sim/world/sim';
import { Clock, Enemy } from '../../../../src/sim/world/traits';

/** A person needs this long to react to a new mark. */
const REACTION_STEPS = 12;
/** Body of the player plus a little care. */
const BODY = 0.6;
/** Below this arc a mark is a line, as the view draws it. */
const LINE_BELOW = 0.2;
const LINE_HALF_WIDTH = 0.6;

interface Mark {
  entity: number;
  x: number;
  z: number;
  angle: number;
  arc: number;
  range: number;
  from: number;
  until: number;
}

const tickOf = (sim: Sim) => sim.world.get(Clock)?.tick ?? 0;

function covers(m: Mark, x: number, z: number): boolean {
  const dx = x - m.x;
  const dz = z - m.z;
  const d = Math.hypot(dx, dz);
  if (d > m.range + BODY) return false;
  if (m.arc >= Math.PI * 2 - 0.01 || d < BODY) return true;
  if (m.arc < LINE_BELOW) {
    const along = dx * Math.sin(m.angle) + dz * Math.cos(m.angle);
    const across = Math.abs(dx * Math.cos(m.angle) - dz * Math.sin(m.angle));
    return along > -BODY && across < LINE_HALF_WIDTH + BODY;
  }
  const off = Math.atan2(dx, dz) - m.angle;
  const turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  return turn <= m.arc / 2 + Math.asin(Math.min(1, BODY / d));
}

export class MarkWatch {
  private marks: Mark[] = [];

  add(mark: Omit<Mark, 'from' | 'until'> & { steps: number }, tick: number): void {
    this.marks.push({ ...mark, from: tick, until: tick + mark.steps + 4 });
  }

  /** Call after every step: the marks come as events. */
  observe(sim: Sim): void {
    const tick = tickOf(sim);
    for (const ev of sim.events) {
      if (ev.type === 'level') this.marks = [];
      if (ev.type === 'telegraph') this.add(ev, tick);
    }
    this.marks = this.marks.filter((m) => m.until > tick && this.canStrike(sim, m));
  }

  private canStrike(sim: Sim, m: Mark): boolean {
    if (m.entity === UNOWNED_MARK) return true;
    const e = m.entity as Entity;
    const state = sim.world.has(e) ? e.get(Enemy)?.state : undefined;
    return state !== undefined && state !== 'stagger' && state !== 'dead' && state !== 'frozen';
  }

  /** Steps until the first mark at this place strikes, or null when the place is safe. */
  strikesIn(sim: Sim, x: number, z: number): number | null {
    const tick = tickOf(sim);
    let first: number | null = null;
    for (const m of this.marks) {
      if (tick - m.from < REACTION_STEPS || !covers(m, x, z)) continue;
      first = Math.min(first ?? Infinity, m.until - tick);
    }
    for (const t of getActiveLiveBossTelegraphs(sim.world)) {
      if (!isPointInBossAttack(t.attack, x, z, BODY)) continue;
      const left = Math.max(1, Math.round((1 - t.progress) * Math.max(30, t.attack.windupTicks)));
      first = Math.min(first ?? Infinity, left);
    }
    return first;
  }

  /**
   * The best place without a mark that can be reached in a straight line: near, and for a fighter at close
   * range not farther from its `foe` than needed.
   */
  wayOut(
    sim: Sim,
    px: number,
    pz: number,
    farthest: number,
    foe: { x: number; z: number; dist: number } | null,
  ): { x: number; z: number; dist: number } | null {
    let best: { x: number; z: number; dist: number } | null = null;
    let bestCost = Infinity;
    for (let dist = 0.6; dist <= farthest && dist < bestCost; dist += 0.6) {
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        const x = px + Math.sin(a) * dist;
        const z = pz + Math.cos(a) * dist;
        const cost = dist + (foe ? Math.max(0, Math.hypot(foe.x - x, foe.z - z) - foe.dist) : 0);
        const cell = cellAt(sim.nav, x, z);
        if (cost >= bestCost || cell < 0 || sim.nav.walk[cell] !== 1) continue;
        if (this.strikesIn(sim, x, z) !== null || !lineOfSight(sim.nav, sim.level, px, pz, x, z)) continue;
        best = { x, z, dist };
        bestCost = cost;
      }
    }
    return best;
  }
}
