/** Sector II: Double Dodge Goggles, Magnet Gloves, Contagion Badge. */
import type { Entity } from 'koota';
import { Body, Enemy, Player, Position } from '../../../world/traits';
import { moveEnemy } from '../../collide';
import { applyCombatAilmentToEnemy } from '../../combat';
import { emit, must, type SimInternal } from '../../internal';
import { isFixed } from '../../supportRoles/state';
import { isNormalEnemy, setStaggered, tickOf } from '../runtime';
import { sectorRelicRuntime } from './runtime';
import { SECTOR_RELIC_RULES } from './tuning.data';

/** The nearest awake enemy to `at` within `reach` that `fits`. Equal distances keep the first. */
function nearestEnemy(
  sim: SimInternal,
  at: { x: number; z: number },
  reach: number,
  fits: (e: Entity) => boolean,
): Entity | null {
  let best: Entity | null = null;
  let bestDist = reach;
  for (const e of sim.world.query(Enemy, Position)) {
    const p = must(e.get(Position));
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d > reach || (best && d >= bestDist) || !must(e.get(Enemy)).awake || !fits(e)) continue;
    best = e;
    bestDist = d;
  }
  return best;
}

/** An attack that passed through a dodge makes the dodge ready again. */
export function acquittalStep(sim: SimInternal): void {
  if (!sim.p.effects.has('clean_acquittal')) return;
  const rt = sectorRelicRuntime(sim);
  const { evaded } = rt;
  rt.evaded = false;
  const tick = tickOf(sim);
  if (!evaded || tick < rt.acquittalReadyAt) return;
  rt.acquittalReadyAt = tick + SECTOR_RELIC_RULES.acquittal.againSteps;
  const pe = must(sim.player);
  pe.set(Player, { ...must(pe.get(Player)), dodgeCooldown: 0 });
  const { x, z } = must(pe.get(Position));
  emit(sim, { type: 'relic', effect: 'clean_acquittal', x, z, radius: 0.9 });
}

/** A weapon hit pulls a second normal enemy into the first; both stagger. */
export function polesStep(sim: SimInternal): void {
  if (!sim.p.effects.has('opposite_poles')) return;
  const rule = SECTOR_RELIC_RULES.poles;
  const rt = sectorRelicRuntime(sim);
  const tick = tickOf(sim);
  if (tick < rt.polesReadyAt) return;
  for (const { target } of rt.hits) {
    if (!isNormalEnemy(target)) continue;
    const at = must(target.get(Position));
    const canCome = (e: Entity) => e !== target && isNormalEnemy(e) && !isFixed(sim.world, e);
    const other = nearestEnemy(sim, at, rule.reach, canCome);
    if (!other) continue;
    rt.polesReadyAt = tick + rule.againSteps;
    const from = must(other.get(Position));
    const start = { x: from.x, z: from.z };
    const dx = at.x - from.x;
    const dz = at.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    const { radius } = must(other.get(Body));
    const pull = d - radius - must(target.get(Body)).radius - rule.gap;
    if (pull > 0) {
      moveEnemy(sim.nav, from, (dx / d) * pull, (dz / d) * pull, radius);
      other.set(Position, from);
    }
    setStaggered(sim, target);
    setStaggered(sim, other);
    emit(sim, {
      type: 'relic',
      effect: 'opposite_poles',
      ...start,
      radius: 0.8,
      line: { x: at.x, z: at.z },
    });
    return;
  }
}

/** A slain enemy passes its ailments to the nearest one. A passed ailment starts no combo. */
export function valveStep(sim: SimInternal): void {
  if (!sim.p.effects.has('overflow_valve')) return;
  const rule = SECTOR_RELIC_RULES.valve;
  const rt = sectorRelicRuntime(sim);
  const { spill } = rt;
  rt.spill = null;
  const tick = tickOf(sim);
  if (!spill || tick < rt.valveReadyAt) return;
  const next = nearestEnemy(sim, spill, rule.reach, () => true);
  if (!next) return;
  rt.valveReadyAt = tick + rule.againSteps;
  rt.spilledOn.add(next);
  for (const id of spill.ids) applyCombatAilmentToEnemy(sim, next, id, rule.buildup, { secondary: true });
  const { x, z } = must(next.get(Position));
  emit(sim, {
    type: 'relic',
    effect: 'overflow_valve',
    x: spill.x,
    z: spill.z,
    radius: 0.8,
    line: { x, z },
  });
}
