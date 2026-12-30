/** The light cone of the third Prop-Tool hit: it staggers and deals no damage. Spec: floodlight-strobe. */
import type { Entity } from 'koota';
import { STROBE } from '../tuning';
import { lineOfSight } from '../world/nav';
import { Body, Enemy, Position } from '../world/traits';
import { isBossInvulnerable } from './bossChoreography';
import { createEnemyMap } from './enemyMap';
import { angleDiff, emit, must, type SimInternal } from './internal';
import { isNormalEnemy, setStaggered, tickOf } from './relics/runtime';
import { addStagger } from './staggerLimits';

/** Tick from which the light can stagger an enemy again. */
const nextAt = createEnemyMap<number>();

function dazzle(sim: SimInternal, e: Entity): void {
  if (isNormalEnemy(e)) {
    const seen = nextAt.ensure(sim.world);
    if (tickOf(sim) < (seen.get(e) ?? 0)) return;
    if (setStaggered(sim, e)) seen.set(e, tickOf(sim) + STROBE.againSteps);
    return;
  }
  const E = { ...must(e.get(Enemy)) };
  if (E.state === 'frozen' || isBossInvulnerable(sim.world, e)) return;
  addStagger(sim, e, E, STROBE.push);
  e.set(Enemy, E);
}

export function throwStrobe(sim: SimInternal, from: { x: number; z: number }, angle: number): void {
  const { range, arc } = STROBE;
  emit(sim, { type: 'heroEffect', effect: 'strobe', x: from.x, z: from.z, radius: range, angle, arc });
  for (const e of [...sim.world.query(Enemy, Position, Body)]) {
    if (!must(e.get(Enemy)).awake) continue;
    const { x, z } = must(e.get(Position));
    const { radius } = must(e.get(Body));
    const d = Math.hypot(x - from.x, z - from.z);
    if (d > range + radius) continue;
    if (d > 1e-6) {
      const off = Math.abs(angleDiff(Math.atan2(x - from.x, z - from.z), angle));
      if (off > arc / 2 + Math.asin(Math.min(1, radius / d))) continue;
    }
    if (lineOfSight(sim.nav, sim.level, from.x, from.z, x, z)) dazzle(sim, e);
  }
}
