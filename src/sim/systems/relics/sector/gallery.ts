/** Sector III: Charged Strike Baton, Triple Target Vest, Ricochet Shotgun. */
import type { Entity } from 'koota';
import { Tile } from '../../../level';
import { cellAt } from '../../../world/nav';
import { Body, Enemy, Position } from '../../../world/traits';
import { damageEnemy } from '../../combat';
import { emit, must, type ProjectileExtra, type SimInternal } from '../../internal';
import { weaponDamage } from '../../weaponDamage';
import { distanceToSegment } from '../geometry';
import { isNormalEnemy, setStaggered, tickOf } from '../runtime';
import { sectorRelicRuntime } from './runtime';
import { SECTOR_RELIC_RULES } from './tuning.data';

/** After a pause the next weapon hit goes on through the target. Reads the hits before they count as an act. */
export function reserveStep(sim: SimInternal): void {
  if (!sim.p.effects.has('uv_reserve')) return;
  const rule = SECTOR_RELIC_RULES.reserve;
  const rt = sectorRelicRuntime(sim);
  const tick = tickOf(sim);
  const first = rt.hits[0];
  const rested = tick - rt.lastActAt > rule.restSteps;
  // step() adds the skill events to the same list under the wider type.
  if (first || sim.events.some((ev) => (ev.type as string) === 'skillCast')) rt.lastActAt = tick;
  if (!first || !rested) return;
  const from = must(must(sim.player).get(Position));
  const dx = first.x - from.x;
  const dz = first.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const dirX = dx / d;
  const dirZ = dz / d;
  const end = { x: first.x + dirX * rule.length, z: first.z + dirZ * rule.length };
  emit(sim, {
    type: 'relic',
    effect: 'uv_reserve',
    x: first.x,
    z: first.z,
    radius: rule.halfWidth,
    line: end,
  });
  const struck = new Set<Entity>(rt.hits.map((h) => h.target));
  const behind: { e: Entity; dist: number }[] = [];
  for (const e of sim.world.query(Enemy, Position, Body)) {
    if (struck.has(e)) continue;
    const p = must(e.get(Position));
    const dist = (p.x - first.x) * dirX + (p.z - first.z) * dirZ;
    if (dist > 0 && distanceToSegment(p, first, end) <= rule.halfWidth + must(e.get(Body)).radius)
      behind.push({ e, dist });
  }
  behind.sort((a, b) => a.dist - b.dist || (a.e as number) - (b.e as number));
  const damage = weaponDamage(sim) * rule.damageShare;
  for (const { e } of behind.slice(0, rule.targets))
    damageEnemy(sim, e, damage, { secondary: true, dirX, dirZ, knockback: 0, stagger: 0 });
}

/** Three attacks whose nearest target is another enemy each time stagger all three. */
export function accordStep(sim: SimInternal): void {
  if (!sim.p.effects.has('three_party_accord')) return;
  const rule = SECTOR_RELIC_RULES.accord;
  const rt = sectorRelicRuntime(sim);
  if (sim.events.some((ev) => (ev.type === 'swing' || ev.type === 'shot') && ev.entity === sim.player))
    rt.attackOpen = true;
  if (!rt.attackOpen || rt.hits.length === 0) return;
  rt.attackOpen = false;
  const from = must(must(sim.player).get(Position));
  const dist = (h: { x: number; z: number }) => Math.hypot(h.x - from.x, h.z - from.z);
  const { target } = rt.hits.reduce((a, b) => (dist(b) < dist(a) ? b : a));
  const tick = tickOf(sim);
  rt.openers = rt.openers.filter((o) => o.tick > tick - rule.windowSteps);
  if (rt.openers.some((o) => o.target === target)) rt.openers = [];
  rt.openers.push({ target, tick });
  if (rt.openers.length < rule.targets) return;
  const parties = rt.openers.map((o) => o.target);
  rt.openers = [];
  if (tick < rt.accordReadyAt) return;
  rt.accordReadyAt = tick + rule.againSteps;
  for (const e of parties) if (sim.world.has(e) && isNormalEnemy(e)) setStaggered(sim, e);
  emit(sim, { type: 'relic', effect: 'three_party_accord', x: from.x, z: from.z, radius: 1.6 });
}

const bounced = new WeakSet<ProjectileExtra>();
/** Directions in which the open side of a wall is searched. */
const PROBES = Array.from({ length: 12 }, (_, i) => ({
  x: Math.sin((i * Math.PI) / 6),
  z: Math.cos((i * Math.PI) / 6),
}));
const PROBE_LENGTH = 0.6;

/**
 * A shot of the player that just entered a wall goes back to where it was and flies on, once.
 * Changes `pos` and `vel`. `part`: seconds of flight since the last free place.
 */
export function bounceShot(
  sim: SimInternal,
  ex: ProjectileExtra | undefined,
  pos: { x: number; z: number },
  vel: { x: number; z: number },
  part: number,
): boolean {
  if (!ex || !sim.p.effects.has('return_angle') || bounced.has(ex)) return false;
  bounced.add(ex);
  const hit = { x: pos.x, z: pos.z };
  pos.x -= vel.x * part;
  pos.z -= vel.z * part;
  let nx = 0;
  let nz = 0;
  for (const p of PROBES) {
    const c = cellAt(sim.nav, hit.x + p.x * PROBE_LENGTH, hit.z + p.z * PROBE_LENGTH);
    if (c < 0 || sim.level.tiles[c] === Tile.WALL) continue;
    nx += p.x;
    nz += p.z;
  }
  const len = Math.hypot(nx, nz);
  const into = len > 1e-6 ? (vel.x * nx + vel.z * nz) / len : 0;
  if (into < 0) {
    vel.x -= (2 * into * nx) / len;
    vel.z -= (2 * into * nz) / len;
  } else {
    vel.x = -vel.x;
    vel.z = -vel.z;
  }
  const seen = sim.events.some((ev) => ev.type === 'relic' && ev.effect === 'return_angle');
  if (!seen) emit(sim, { type: 'relic', effect: 'return_angle', x: pos.x, z: pos.z, radius: 0.4 });
  return true;
}
