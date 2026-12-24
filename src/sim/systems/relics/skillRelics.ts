/** Feedback Loop and Dead Channel: what a skill does with them. */
import { Body, Enemy, Player, Position } from '../../world/traits';
import { moveCircle } from '../collide';
import { emit, must, type SimInternal } from '../internal';
import type { SkillEvent, SkillLoadoutState } from '../skills';
import { isNormalEnemy, relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

/** Pulls normal enemies toward the player when a skill starts after standing still. */
function deadChannel(sim: SimInternal): void {
  if (!sim.p.effects.has('dead_channel')) return;
  const rule = RELIC_RULES.deadChannel;
  const rt = relicRuntime(sim);
  const pe = must(sim.player);
  if (must(pe.get(Player)).stillSteps < rule.stillSteps || tickOf(sim) < rt.pullReadyAt) return;
  rt.pullReadyAt = tickOf(sim) + rule.stillSteps;
  const pos = must(pe.get(Position));
  const own = must(pe.get(Body)).radius;
  emit(sim, { type: 'relic', effect: 'dead_channel', x: pos.x, z: pos.z, radius: rule.radius });
  for (const e of sim.world.query(Enemy, Position, Body)) {
    if (!isNormalEnemy(e)) continue;
    const p = must(e.get(Position));
    const { radius } = must(e.get(Body));
    const dx = pos.x - p.x;
    const dz = pos.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > rule.radius || d < 1e-6) continue;
    const pull = Math.min(rule.pull, d - own - radius - rule.gap);
    if (pull <= 0) continue;
    moveCircle(sim.nav, p, (dx / d) * pull, (dz / d) * pull, radius);
    e.set(Position, p);
  }
}

/** Call once per step after the skills ran. */
export function skillRelicStep(sim: SimInternal, loadout: SkillLoadoutState): void {
  const rt = relicRuntime(sim);
  // step() adds the skill events to the same list under the wider type.
  for (const ev of [...sim.events] as unknown as SkillEvent[]) {
    if (ev.type === 'skillCast') {
      rt.cast = { slot: ev.slot, targets: new Set(), paid: false };
      deadChannel(sim);
    } else if (ev.type === 'skillHit' && rt.cast?.slot === ev.slot) {
      rt.cast.targets.add(ev.target);
    }
  }
  const cast = rt.cast;
  if (!cast || cast.paid || cast.targets.size < RELIC_RULES.feedback.targets) return;
  if (!sim.p.effects.has('feedback_loop')) return;
  cast.paid = true;
  const slot = loadout.slots.find((_, i) => i === cast.slot);
  if (!slot || slot.rechargeSteps <= 0) return;
  slot.rechargeSteps = Math.ceil(slot.rechargeSteps * RELIC_RULES.feedback.keep);
  if (slot.cooldownSteps > 0) slot.cooldownSteps = slot.rechargeSteps;
  const pos = must(must(sim.player).get(Position));
  emit(sim, { type: 'relic', effect: 'feedback_loop', x: pos.x, z: pos.z, radius: 1.2 });
}
