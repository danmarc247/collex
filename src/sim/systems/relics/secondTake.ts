/** Exploding Decoy Cue: slain trash stands up again as a harmless decoy that bursts into paint. */
import { Paint } from '../../world/events';
import { Decoy, Position } from '../../world/traits';
import { emit, type SimInternal } from '../internal';
import { splatBlob } from '../paint';
import { relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.secondTake;

/** Call after all kills of the step. */
export function secondTakeStep(sim: SimInternal): void {
  if (!sim.p.effects.has('second_take')) return;
  const rt = relicRuntime(sim);
  const tick = tickOf(sim);
  if (tick < rt.takeReadyAt) return;
  const slain = sim.events.find((ev) => ev.type === 'death' && !ev.elite && ev.kind !== 'understudy');
  if (slain?.type !== 'death') return;
  rt.takeReadyAt = tick + RULE.cooldownSteps;
  const at = { x: slain.x, z: slain.z };
  sim.world.spawn(Decoy({ steps: RULE.decoySteps, bursts: true }), Position(at));
  emit(sim, { type: 'relic', effect: 'second_take', ...at, radius: 0.6 });
}

export function burstSecondTake(sim: SimInternal, at: { x: number; z: number }): void {
  const fx = sim.p.effects;
  const paint = fx.has('industrial_cyan')
    ? Paint.CYAN
    : fx.has('monochrome_bleach')
      ? Paint.WHITE
      : Paint.CRIMSON;
  splatBlob(sim, at.x, at.z, RULE.burstRadius, paint);
  emit(sim, { type: 'relic', effect: 'second_take', ...at, radius: RULE.burstRadius });
}
