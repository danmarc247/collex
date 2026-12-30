/** Sector IV: Stim Blast Gloves, Running Charge Boots, Ice Pillar Rifle. */
import { type Entity, getStore } from 'koota';
import { Q_ENEMY_POS_BODY, Q_PROJ_POS } from '../../../world/queries';
import { Body, Enemy, Player, Position, PrevPosition, Projectile } from '../../../world/traits';
import { moveEnemy } from '../../collide';
import { emit, must, type SimInternal } from '../../internal';
import { isFixed } from '../../supportRoles/state';
import { distanceToSegment } from '../geometry';
import { isNormalEnemy, setStaggered, tickOf } from '../runtime';
import { type FrostColumn, sectorRelicRuntime } from './runtime';
import { SECTOR_RELIC_RULES } from './tuning.data';

/** A stim erases enemy shots around the player and pushes normal enemies away. */
export function allowanceStep(sim: SimInternal): void {
  if (!sim.p.effects.has('blank_allowance')) return;
  let hasStim = false;
  for (let i = 0; i < sim.events.length; i++) {
    if (sim.events[i]?.type === 'stim') {
      hasStim = true;
      break;
    }
  }
  if (!hasStim) return;
  const rule = SECTOR_RELIC_RULES.allowance;
  const at = must(must(sim.player).get(Position));
  const projs = sim.world.query(Q_PROJ_POS);
  if (projs.length > 0) {
    const projStore = getStore(sim.world, Projectile);
    const posStore = getStore(sim.world, Position);
    const r2 = rule.eraseRadius * rule.eraseRadius;
    for (let i = 0; i < projs.length; i++) {
      const e = projs[i] as Entity;
      const row = (e as number) & 0xfffff;
      if (projStore.fromPlayer[row]) continue;
      const dx = (posStore.x[row] as number) - at.x;
      const dz = (posStore.z[row] as number) - at.z;
      if (dx * dx + dz * dz > r2) continue;
      sim.projExtra.delete(e);
      e.destroy();
    }
  }
  const enemies = sim.world.query(Q_ENEMY_POS_BODY);
  if (enemies.length > 0) {
    const enemyStore = getStore(sim.world, Enemy);
    const posStore = getStore(sim.world, Position);
    const bodyStore = getStore(sim.world, Body);
    const pScratch = { x: 0, z: 0 };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i] as Entity;
      const row = (e as number) & 0xfffff;
      if (enemyStore.elite[row] || enemyStore.kind[row] === 'understudy' || isFixed(sim.world, e)) continue;
      const px = posStore.x[row] as number;
      const pz = posStore.z[row] as number;
      const dx = px - at.x;
      if (Math.abs(dx) > rule.pushRadius) continue;
      const dz = pz - at.z;
      if (Math.abs(dz) > rule.pushRadius) continue;
      const d = Math.hypot(dx, dz);
      if (d > rule.pushRadius || d < 1e-6) continue;
      pScratch.x = px;
      pScratch.z = pz;
      moveEnemy(
        sim.nav,
        pScratch,
        (dx / d) * rule.push,
        (dz / d) * rule.push,
        bodyStore.radius[row] as number,
      );
      posStore.x[row] = pScratch.x;
      posStore.z[row] = pScratch.z;
    }
  }
  emit(sim, { type: 'relic', effect: 'blank_allowance', x: at.x, z: at.z, radius: rule.eraseRadius });
}

/** A run without a stop charges the next weapon hit, which throws a normal enemy through the others. */
export function courseStep(sim: SimInternal): void {
  if (!sim.p.effects.has('plotted_course')) return;
  const rule = SECTOR_RELIC_RULES.course;
  const rt = sectorRelicRuntime(sim);
  const pe = must(sim.player);
  const at = must(pe.get(Position));
  const before = must(pe.get(PrevPosition));
  const { stillSteps } = must(pe.get(Player));
  const charged = rt.ran >= rule.run;
  if (stillSteps > (charged ? rule.keepSteps : 0)) rt.ran = 0;
  else rt.ran += Math.min(1, Math.hypot(at.x - before.x, at.z - before.z));
  if (!charged) return;
  const hit = rt.hits.find((h) => isNormalEnemy(h.target) && !isFixed(sim.world, h.target));
  if (!hit) return;
  rt.ran = 0;
  const { target } = hit;
  const p = must(target.get(Position));
  const from = { x: p.x, z: p.z };
  const dx = p.x - at.x;
  const dz = p.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  const { radius } = must(target.get(Body));
  moveEnemy(sim.nav, p, (dx / d) * rule.throw, (dz / d) * rule.throw, radius);
  target.set(Position, p);
  setStaggered(sim, target);
  const enemies = sim.world.query(Q_ENEMY_POS_BODY);
  if (enemies.length > 0) {
    const enemyStore = getStore(sim.world, Enemy);
    const posStore = getStore(sim.world, Position);
    const bodyStore = getStore(sim.world, Body);
    const posScratch = { x: 0, z: 0 };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i] as Entity;
      if (e === target) continue;
      const row = (e as number) & 0xfffff;
      if (enemyStore.elite[row] || enemyStore.kind[row] === 'understudy') continue;
      const reach = radius + (bodyStore.radius[row] as number) + rule.reach;
      posScratch.x = posStore.x[row] as number;
      posScratch.z = posStore.z[row] as number;
      if (distanceToSegment(posScratch, from, p) <= reach) setStaggered(sim, e);
    }
  }
  emit(sim, {
    type: 'relic',
    effect: 'plotted_course',
    ...from,
    radius: 0.8,
    line: { x: p.x, z: p.z },
  });
}

const showColumn = (sim: SimInternal, c: FrostColumn): void =>
  emit(sim, {
    type: 'relic',
    effect: 'frost_escrow',
    x: c.x,
    z: c.z,
    radius: SECTOR_RELIC_RULES.escrow.radius,
  });

/** A slain normal enemy leaves a column of ice. Shown again every few steps while it stands. */
export function escrowStep(sim: SimInternal): void {
  const rt = sectorRelicRuntime(sim);
  const hasEscrow = sim.p.effects.has('frost_escrow');
  if (rt.columns.length === 0 && !hasEscrow) return;
  const rule = SECTOR_RELIC_RULES.escrow;
  const tick = tickOf(sim);
  if (rt.columns.length > 0) {
    let write = 0;
    for (let i = 0; i < rt.columns.length; i++) {
      const c = rt.columns[i];
      if (c && tick < c.until) {
        rt.columns[write++] = c;
        if ((c.until - tick) % rule.pulseSteps === 0) showColumn(sim, c);
      }
    }
    rt.columns.length = write;
  }
  if (!hasEscrow || tick < rt.escrowReadyAt) return;
  for (let i = 0; i < sim.events.length; i++) {
    const ev = sim.events[i];
    if (ev && ev.type === 'death' && !ev.elite && ev.kind !== 'understudy') {
      rt.escrowReadyAt = tick + rule.againSteps;
      const column = { x: ev.x, z: ev.z, until: tick + rule.steps };
      rt.columns.push(column);
      if (rt.columns.length > rule.max) rt.columns.shift();
      showColumn(sim, column);
      return;
    }
  }
}

/** True when a column of ice stands in the way of an enemy shot at x, z. */
export function columnStops(sim: SimInternal, x: number, z: number, radius: number): boolean {
  const columns = sectorRelicRuntime(sim).columns;
  if (columns.length === 0) return false;
  const reach = SECTOR_RELIC_RULES.escrow.radius + radius;
  const reach2 = reach * reach;
  for (let i = 0; i < columns.length; i++) {
    const c = columns[i];
    if (!c) continue;
    const dx = c.x - x;
    const dz = c.z - z;
    if (dx * dx + dz * dz <= reach2) return true;
  }
  return false;
}
