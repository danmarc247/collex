import { STIM, stimDose } from '../tuning';
import { Clock, Health } from '../world/traits';
import { ailmentHealMult, cleanseAilment, getAilmentState, resetAilmentState } from './ailments';
import { clearDamageHistory } from './damageHistory';
import { emit, inventory, must, type SimInternal } from './internal';
import { getPassiveSkillsState, onSurvivalCritOrKill, resetPassiveTransientState } from './survivalPassives';

/** Gives the living player `amount` health, less while an ailment weakens healing. */
export function healPlayer(sim: SimInternal, amount: number): void {
  if (!sim.player || amount <= 0) return;
  const h = must(sim.player.get(Health));
  if (h.hp <= 0) return;
  sim.player.set(Health, { hp: Math.min(h.max, h.hp + amount * ailmentHealMult(sim)), max: h.max });
}

/** Leech: a share of the damage dealt comes back as health. */
export function leechLife(sim: SimInternal, damage: number): void {
  healPlayer(sim, (damage * (sim.p.stats.leechPct ?? 0)) / 100);
}

/** The healing passives that answer a critical hit or a kill. */
export function siphonLife(sim: SimInternal, kind: 'crit' | 'kill'): void {
  if (!sim.player) return;
  const h = must(sim.player.get(Health));
  if (h.hp <= 0) return;
  const siphon = onSurvivalCritOrKill(getPassiveSkillsState(sim), { kind, hp: h.hp, maxHp: h.max });
  if (siphon.hpRestored > 0) healPlayer(sim, siphon.hp - h.hp);
  for (const ev of siphon.events) emit(sim, ev);
}

/** Every injected stim cures Poison first, so its own healing counts in full. */
export function stimInjected(sim: SimInternal): void {
  inventory(sim.world).stimCooldown = STIM.cooldown;
  cleanseAilment(sim, 'poison', 'stim');
  emit(sim, { type: 'stim' });
}

/** A stim is refused only when it would do nothing: at full health and without Poison. */
export function stimHelps(sim: SimInternal): boolean {
  const h = sim.player?.get(Health);
  return h !== undefined && (h.hp < h.max || getAilmentState(sim).poison.active);
}

/** Part of the healing comes at once, the rest over the next steps (`stimStep`). */
export function injectStim(sim: SimInternal): void {
  if (!sim.player) return;
  stimInjected(sim);
  const total = stimDose(must(sim.player.get(Health)).max, sim.p.stats.stimHealPct);
  const instant = total * 0.35;
  healPlayer(sim, instant);
  sim.p.stimSteps = STIM.steps;
  sim.p.stimPerStep = (total - instant) / STIM.steps;
}

/** Arriving at a hub, by the exit or after a death, ends every passing effect. */
export function clearPassingEffects(sim: SimInternal): void {
  resetPassiveTransientState(getPassiveSkillsState(sim));
  resetAilmentState(sim);
  clearDamageHistory(sim);
}

/** Stims heal over time. */
export function stimStep(sim: SimInternal): void {
  if (!sim.player) return;
  if (must(sim.world.get(Clock)).tick % STIM.recoveryPeriod === 0) {
    const { hp, max } = must(sim.player.get(Health));
    if (hp > 0 && hp < max) healPlayer(sim, max * STIM.recoveryShare);
  }
  if (sim.p.stimSteps <= 0) return;
  sim.p.stimSteps--;
  if (must(sim.player.get(Health)).hp <= 0) {
    sim.p.stimSteps = 0;
    return;
  }
  healPlayer(sim, sim.p.stimPerStep);
}
