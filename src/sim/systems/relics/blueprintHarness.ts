/** Emergency Shield Vest: heavy losses within a second block projectiles for a while. */
import { Health, Position } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.harness;

/** Call at the end of the step, when all damage of the step is done. */
export function harnessStep(sim: SimInternal): void {
  if (!sim.p.effects.has('blueprint_harness') || !sim.player) {
    const rt = relicRuntime(sim);
    if (rt.hp !== null || rt.losses.length > 0) {
      rt.hp = null;
      rt.losses.length = 0;
    }
    return;
  }
  const rt = relicRuntime(sim);
  const { hp, max } = must(sim.player.get(Health));
  const tick = tickOf(sim);
  if (rt.hp !== null && hp < rt.hp) rt.losses.push({ tick, amount: rt.hp - hp });
  rt.hp = hp;
  const cutoff = tick - RULE.windowSteps;
  let write = 0;
  let lost = 0;
  for (let i = 0; i < rt.losses.length; i++) {
    const l = rt.losses[i];
    if (l && l.tick > cutoff) {
      rt.losses[write++] = l;
      lost += l.amount;
    }
  }
  rt.losses.length = write;
  if (hp <= 0 || tick < rt.harnessReadyAt || lost < max * RULE.healthShare) return;
  rt.blockUntil = tick + RULE.blockSteps;
  rt.harnessReadyAt = tick + RULE.cooldownSteps;
  const { x, z } = must(sim.player.get(Position));
  emit(sim, { type: 'relic', effect: 'blueprint_harness', x, z, radius: 1.6 });
}

/** True when the harness stops a projectile that reached the player at x, z. */
export function harnessBlocks(sim: SimInternal, x: number, z: number): boolean {
  if (!sim.p.effects.has('blueprint_harness') || tickOf(sim) > relicRuntime(sim).blockUntil) return false;
  emit(sim, { type: 'relic', effect: 'blueprint_harness', x, z, radius: 0.6 });
  return true;
}
