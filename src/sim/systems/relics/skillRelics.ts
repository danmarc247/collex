/** Feedback Loop and Dead Channel: what a skill does with them. */
import { type Entity, getStore } from 'koota';
import { Q_ENEMY_POS_BODY } from '../../world/queries';
import { Body, Enemy, Player, Position } from '../../world/traits';
import { moveEnemy } from '../collide';
import { emit, must, type SimInternal } from '../internal';
import type { SkillEvent, SkillLoadoutState } from '../skills';
import { isFixed } from '../supportRoles/state';
import { type RelicRuntime, relicRuntime, tickOf } from './runtime';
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
  const list = sim.world.query(Q_ENEMY_POS_BODY);
  if (list.length === 0) return;
  const enemyStore = getStore(sim.world, Enemy);
  const posStore = getStore(sim.world, Position);
  const bodyStore = getStore(sim.world, Body);
  const pScratch = { x: 0, z: 0 };
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Entity;
    const row = (e as number) & 0xfffff;
    if (enemyStore.elite[row] || enemyStore.kind[row] === 'understudy' || isFixed(sim.world, e)) continue;
    const px = posStore.x[row] as number;
    const pz = posStore.z[row] as number;
    const dx = pos.x - px;
    if (Math.abs(dx) > rule.radius) continue;
    const dz = pos.z - pz;
    if (Math.abs(dz) > rule.radius) continue;
    const d = Math.hypot(dx, dz);
    if (d > rule.radius || d < 1e-6) continue;
    const radius = bodyStore.radius[row] as number;
    const pull = Math.min(rule.pull, d - own - radius - rule.gap);
    if (pull <= 0) continue;
    pScratch.x = px;
    pScratch.z = pz;
    moveEnemy(sim.nav, pScratch, (dx / d) * pull, (dz / d) * pull, radius);
    posStore.x[row] = pScratch.x;
    posStore.z[row] = pScratch.z;
  }
}

/** Call once per step after the skills ran. */
export function skillRelicStep(sim: SimInternal, loadout: SkillLoadoutState): void {
  const hasDeadChannel = sim.p.effects.has('dead_channel');
  const hasFeedback = sim.p.effects.has('feedback_loop');
  if (!hasDeadChannel && !hasFeedback) return;
  const rt = relicRuntime(sim);
  const casts = hasFeedback ? castsOf(rt) : null;
  // step() adds the skill events to the same list under the wider type.
  const events = sim.events as unknown as readonly SkillEvent[];
  const evCount = events.length;
  let readySlots: Set<number> | null = null;
  for (let i = 0; i < evCount; i++) {
    const ev = events[i];
    if (!ev) continue;
    if (ev.type === 'skillCast') {
      if (casts) casts.set(ev.slot, { targets: new Set(), paid: false });
      if (hasDeadChannel) deadChannel(sim);
    } else if (ev.type === 'skillHit' && casts) {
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
  if (!hasFeedback || !casts || !readySlots) return;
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
