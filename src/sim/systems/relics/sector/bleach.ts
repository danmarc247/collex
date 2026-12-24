/** Sector IV: Blank Allowance, Plotted Course, Frost Escrow. */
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
  if (!sim.p.effects.has('blank_allowance') || !sim.events.some((ev) => ev.type === 'stim')) return;
  const rule = SECTOR_RELIC_RULES.allowance;
  const at = must(must(sim.player).get(Position));
  for (const e of [...sim.world.query(Projectile, Position)]) {
    const p = must(e.get(Position));
    if (must(e.get(Projectile)).fromPlayer || Math.hypot(p.x - at.x, p.z - at.z) > rule.eraseRadius) continue;
    sim.projExtra.delete(e);
    e.destroy();
  }
  for (const e of sim.world.query(Enemy, Position, Body)) {
    if (!isNormalEnemy(e) || isFixed(sim.world, e)) continue;
    const p = must(e.get(Position));
    const dx = p.x - at.x;
    const dz = p.z - at.z;
    const d = Math.hypot(dx, dz);
    if (d > rule.pushRadius || d < 1e-6) continue;
    moveEnemy(sim.nav, p, (dx / d) * rule.push, (dz / d) * rule.push, must(e.get(Body)).radius);
    e.set(Position, p);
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
  setStaggered(target);
  for (const e of sim.world.query(Enemy, Position, Body)) {
    if (e === target || !isNormalEnemy(e)) continue;
    const reach = radius + must(e.get(Body)).radius + rule.reach;
    if (distanceToSegment(must(e.get(Position)), from, p) <= reach) setStaggered(e);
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
  const rule = SECTOR_RELIC_RULES.escrow;
  const rt = sectorRelicRuntime(sim);
  const tick = tickOf(sim);
  rt.columns = rt.columns.filter((c) => tick < c.until);
  for (const c of rt.columns) if ((c.until - tick) % rule.pulseSteps === 0) showColumn(sim, c);
  if (!sim.p.effects.has('frost_escrow') || tick < rt.escrowReadyAt) return;
  const slain = sim.events.find((ev) => ev.type === 'death' && !ev.elite && ev.kind !== 'understudy');
  if (slain?.type !== 'death') return;
  rt.escrowReadyAt = tick + rule.againSteps;
  const column = { x: slain.x, z: slain.z, until: tick + rule.steps };
  rt.columns.push(column);
  if (rt.columns.length > rule.max) rt.columns.shift();
  showColumn(sim, column);
}

/** True when a column of ice stands in the way of an enemy shot at x, z. */
export function columnStops(sim: SimInternal, x: number, z: number, radius: number): boolean {
  const reach = SECTOR_RELIC_RULES.escrow.radius + radius;
  return sectorRelicRuntime(sim).columns.some((c) => Math.hypot(c.x - x, c.z - z) <= reach);
}
