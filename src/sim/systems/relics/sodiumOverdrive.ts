/** Sodium Overdrive: crits leave amber paint; a normal enemy standing in amber cannot start an attack for a while. */
import { Paint } from '../../world/events';
import { Enemy, Position } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { paintAt, splatBlob } from '../paint';
import { isNormalEnemy, relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.sodium;

/** Call after all hits of the step. */
export function sodiumStep(sim: SimInternal): void {
  if (!sim.p.effects.has('sodium_overdrive')) return;
  // A crit that kills already leaves its amber through the kill splash.
  const crits = sim.events.flatMap((ev) =>
    ev.type === 'hit' && ev.crit && !ev.player && !ev.killed ? [ev] : [],
  );
  for (const c of crits) splatBlob(sim, c.x, c.z, RULE.smearRadius, Paint.AMBER);
  const { blindAgainAt } = relicRuntime(sim);
  const tick = tickOf(sim);
  for (const e of sim.world.query(Enemy, Position)) {
    if (tick < (blindAgainAt.get(e) ?? 0) || !isNormalEnemy(e)) continue;
    const { x, z } = must(e.get(Position));
    if (paintAt(sim, x, z) !== Paint.AMBER) continue;
    const E = must(e.get(Enemy));
    blindAgainAt.set(e, tick + RULE.againSteps);
    e.set(Enemy, { ...E, attackCooldown: Math.max(E.attackCooldown, RULE.steps) });
    emit(sim, { type: 'relic', effect: 'sodium_overdrive', x, z, radius: 0.6 });
  }
}
