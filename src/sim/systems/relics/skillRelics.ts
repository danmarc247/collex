/** Quick Recharge Gloves: a cast that hits many gets cooldown back. */
import { Position } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import type { SkillEvent, SkillLoadoutState } from '../skills';
import { type RelicRuntime, relicRuntime } from './runtime';
import { RELIC_RULES } from './tuning';

interface CastRecord {
  targets: Set<number>;
  paid: boolean;
}

const castsByRuntime = new WeakMap<RelicRuntime, Map<number, CastRecord>>();

function castsOf(rt: RelicRuntime): Map<number, CastRecord> {
  let casts = castsByRuntime.get(rt);
  if (!casts) {
    casts = new Map();
    castsByRuntime.set(rt, casts);
  }
  return casts;
}

/** Call once per step after the skills ran. */
export function skillRelicStep(sim: SimInternal, loadout: SkillLoadoutState): void {
  if (!sim.p.effects.has('feedback_loop')) return;
  const casts = castsOf(relicRuntime(sim));
  // step() adds the skill events to the same list under the wider type.
  const events = sim.events as unknown as readonly SkillEvent[];
  const evCount = events.length;
  let readySlots: Set<number> | null = null;
  for (let i = 0; i < evCount; i++) {
    const ev = events[i];
    if (!ev) continue;
    if (ev.type === 'skillCast') casts.set(ev.slot, { targets: new Set(), paid: false });
    else if (ev.type === 'skillHit') {
      const cast = casts.get(ev.slot);
      if (cast && !cast.paid) {
        cast.targets.add(ev.target);
        if (cast.targets.size >= RELIC_RULES.feedback.targets) {
          readySlots ??= new Set();
          readySlots.add(ev.slot);
        }
      }
    }
  }
  if (!readySlots) return;
  for (const slotIndex of readySlots) {
    const cast = casts.get(slotIndex);
    if (!cast || cast.paid || cast.targets.size < RELIC_RULES.feedback.targets) continue;
    cast.paid = true;
    const slot = loadout.slots[slotIndex];
    if (!slot || slot.rechargeSteps <= 0) continue;
    slot.rechargeSteps = Math.ceil(slot.rechargeSteps * RELIC_RULES.feedback.keep);
    if (slot.cooldownSteps > 0) slot.cooldownSteps = slot.rechargeSteps;
    const pos = must(must(sim.player).get(Position));
    emit(sim, { type: 'relic', effect: 'feedback_loop', x: pos.x, z: pos.z, radius: 1.2 });
  }
}
