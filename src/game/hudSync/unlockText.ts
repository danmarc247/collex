/** Name and effect of everything a level-up can unlock, looked up by the id in the `levelUp` event. */
import { TIER_NAMES, type Tier } from '../../sim/items';
import { CHASSIS_PROFILES } from '../../sim/systems/chassisProfiles';
import { SKILL_DEFS, type SkillId } from '../../sim/systems/skills';
import { PASSIVE_DEFS, type SurvivalPassiveId } from '../../sim/systems/survivalPassives';
import type { UnlockInfo } from '../hud/state';

const P = PASSIVE_DEFS;
const pct = (share: number): string => `${Math.round(share * 100)} %`;
const seconds = (steps: number): string => `${steps / 60} s`;

const PASSIVE_EFFECTS: Readonly<Record<SurvivalPassiveId, string>> = {
  emergency_capacitor: `A deadly hit leaves you at ${pct(P.emergency_capacitor.hpFloorPct)} health behind a shield. Recharges in ${seconds(P.emergency_capacitor.cooldownSteps)}.`,
  reactive_carapace: `Each hit taken lowers further damage by ${pct(P.reactive_carapace.drPerStack)}, up to ${pct(P.reactive_carapace.maxDr)}.`,
  kinetic_siphon: `Critical hits and kills restore health and build a shield.`,
  thermal_grounding: `Ailments build up ${pct(1 - P.thermal_grounding.buildupMult)} slower and burn ${pct(1 - P.thermal_grounding.dotMult)} weaker.`,
  evade_phase: `After a dodge you take ${pct(P.evade_phase.damageReduction)} less damage for ${seconds(P.evade_phase.windowSteps)} and deflect one hit.`,
  adrenaline_surge: `Below ${pct(P.adrenaline_surge.hpThresholdPct)} health you move ${P.adrenaline_surge.moveSpeedBonusPct} % faster and regain energy sooner.`,
  auto_stim_injector: `Uses a stim by itself below ${pct(P.auto_stim_injector.hpThresholdPct)} health. Recharges in ${seconds(P.auto_stim_injector.cooldownSteps)}.`,
  reinforced_bulkhead: `Stand still beside a wall to build an extra shield.`,
};

/** Null for an id this version does not know. */
export function describeUnlock(id: string): UnlockInfo | null {
  if (id.startsWith('tier:')) {
    const name = TIER_NAMES[Number(id.slice(5)) as Tier];
    return name
      ? { id, name: `${name} items`, effect: 'Enemies and stores can now offer this rarity.' }
      : null;
  }
  if (Object.hasOwn(PASSIVE_DEFS, id)) {
    const passive = id as SurvivalPassiveId;
    return { id, name: PASSIVE_DEFS[passive].name, effect: PASSIVE_EFFECTS[passive] };
  }
  if (Object.hasOwn(SKILL_DEFS, id)) {
    const skill = SKILL_DEFS[id as SkillId];
    return { id, name: skill.name, effect: skill.description };
  }
  for (const profile of Object.values(CHASSIS_PROFILES))
    for (const perk of [profile.midPerk, profile.endgameKeystone])
      if (perk.id === id) return { id, name: perk.name, effect: perk.description };
  return null;
}
