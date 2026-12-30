/** Pell Hargreave: the walkable way to the nearest of the last enemies, before the radar shows them. */
import { hexToWorld } from '../../core';
import { cellAt, downhillCell, fillField, type NavGrid, UNREACHABLE } from '../../world/nav';
import { Q_ENEMY_POS } from '../../world/queries';
import { Enemy, Position } from '../../world/traits';
import { campaignEnemyLevel } from '../campaignXp';
import type { SimInternal } from '../internal';
import { STRAGGLER_PING_MAX_HOSTILES } from '../sectorClearance';
import type { Hero } from './flank';
import { PARTNER } from './tuning';

/** How many are left when the call applies, or 0. The radar counts the same way. */
export function lastCount(sim: SimInternal, rank: number): number {
  if (sim.levelKills === 0 || campaignEnemyLevel(sim) === null) return 0;
  const all = sim.world.query(Q_ENEMY_POS);
  const { from, fromPerRank } = PARTNER.last;
  if (all.length <= STRAGGLER_PING_MAX_HOSTILES || all.length > from + fromPerRank * rank) return 0;
  return all.some((e) => e.get(Enemy)?.kind === 'understudy') ? 0 : all.length;
}

/** Distance to the nearest enemy as the crow flies. */
export function nearestEnemy(sim: SimInternal, hero: Hero): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (const e of sim.world.query(Q_ENEMY_POS)) {
    const at = e.get(Position);
    if (at) nearest = Math.min(nearest, Math.hypot(at.x - hero.x, at.z - hero.z));
  }
  return nearest;
}

/**
 * A point a few steps ahead on the way to the enemy with the shortest walk, or null when none can be
 * reached. The field is private: the enemies share `nav.pursuit`, and filling it early would move them.
 */
export function wayToNearest(
  sim: SimInternal,
  hero: Hero,
  buffer: { field?: Uint16Array },
): { x: number; z: number } | null {
  const nav: NavGrid = sim.nav;
  const goal = cellAt(nav, hero.x, hero.z);
  if (goal < 0) return null;
  if (buffer.field?.length !== nav.walk.length) buffer.field = new Uint16Array(nav.walk.length);
  const { field } = buffer;
  fillField(nav, goal, field, UNREACHABLE - 1);
  let cell = -1;
  let cost: number = UNREACHABLE;
  for (const e of sim.world.query(Q_ENEMY_POS)) {
    const at = e.get(Position);
    if (!at) continue;
    const c = cellAt(nav, at.x, at.z);
    const d = field[c] ?? UNREACHABLE;
    if (d < cost) {
      cell = c;
      cost = d;
    }
  }
  if (cell < 0) return null;
  // Walk back from the enemy to the hero and keep the last few cells.
  const { ahead } = PARTNER.last;
  const last: number[] = [];
  for (let c = cell; c !== goal && c >= 0; c = downhillCell(nav, field, c)) {
    last.push(c);
    if (last.length > ahead) last.shift();
  }
  const mark = last[0] ?? cell;
  return hexToWorld(mark % nav.w, Math.floor(mark / nav.w));
}
