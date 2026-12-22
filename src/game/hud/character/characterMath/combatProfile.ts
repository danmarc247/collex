/** The combat profile: every section put together. */

import { sheet, WEAPON_CLASS_NAMES } from '../../../../sim/items';
import { xpForLevel } from '../../../../sim/systems/rating';
import { DEFAULT_CHARACTER } from './chassis';
import { weaponBaseDamage } from './damageWaterfall';
import type { Equipped } from './equipping';
import { ailmentNumbers } from './profile/ailments';
import { mergeStats, normalizeEquipped, resolvePassivesSnapshot } from './profile/equippedStats';
import { mobilityFormulas, mobilityNumbers } from './profile/mobility';
import { offenseFormulas, offenseNumbers } from './profile/offense';
import { passivesSummary } from './profile/passives';
import { adrenalineRuns } from './profile/shields';
import { survivalFormulas, survivalNumbers } from './profile/survival';
import { ailmentMastery, ailmentSynergies } from './profile/synergies';
import type { CombatProfileInput, CombatProfileViewModel } from './profile/types';
import { radarValues } from './radarValues';
import { resolveGrantedSkillPreview } from './skillPreview';
import type { CombatStatsInput, EquippedOrSkillMap } from './skillTypes';

/** Formula texts of all sections; the keys stay in display order. */
type ProfileFormulas = CombatProfileViewModel['formulas'];

/** Level, XP and weapon of the character, with the defaults of a new game. */
function characterSummary(
  input: CombatProfileInput,
  equipped: Equipped,
): CombatProfileViewModel['character'] {
  const level = Math.max(1, Math.floor(input.character?.level ?? DEFAULT_CHARACTER.level));
  const xp = Math.max(0, input.character?.xp ?? DEFAULT_CHARACTER.xp);
  const xpNext = Math.max(1, input.character?.xpNext ?? xpForLevel(level));
  const weaponClass =
    input.character?.weaponClass ?? equipped.weapon?.weaponClass ?? DEFAULT_CHARACTER.weaponClass;
  const hasWeapon = input.character?.hasWeapon ?? equipped.weapon !== null;
  return { level, xp, xpNext, weaponClass, weaponClassName: WEAPON_CLASS_NAMES[weaponClass], hasWeapon };
}

/**
 * Pure deterministic builder for the Character Sheet Combat Profile view model:
 * Offense, Survival (EHP/Armor/Shield/Resistances), Mobility, Survival Passives,
 * Ailment Mastery, hover/focus formula strings, and 1-2-3-4 Granted Skill Preview.
 */
export function buildCombatProfileViewModel(input: CombatProfileInput = {}): CombatProfileViewModel {
  const equipped = normalizeEquipped(input.equipped);
  const character = characterSummary(input, equipped);
  const { level, weaponClass, hasWeapon } = character;

  const { state: passives, staticStats } = resolvePassivesSnapshot(equipped, level, input);
  const rawSheet = input.stats ? { ...input.stats } : (sheet(equipped) as CombatStatsInput);
  const stats =
    !input.stats && input.includePassiveStaticStats ? mergeStats(rawSheet, staticStats) : rawSheet;
  const weaponBase = input.weaponBaseDamage ?? weaponBaseDamage(equipped.weapon);
  const hitSource = { stats, weaponBase, level, weaponClass, hasWeapon };
  const adrenalineActive = adrenalineRuns(passives);

  const offense = offenseNumbers(hitSource, input.streak);
  const ailments = ailmentNumbers(input, equipped, passives);
  const survival = survivalNumbers(input, stats, level, passives, ailments.incomingDamageMult);
  const mobility = mobilityNumbers(stats, adrenalineActive);
  const formulas: ProfileFormulas = {
    ...offenseFormulas(hitSource, offense),
    ...survivalFormulas(survival, ailments.resistances, stats, level),
    ...mobilityFormulas(mobility),
  };

  return {
    character,
    stats,
    offense: {
      ...offense,
      formulas: {
        dps: formulas.dps.expanded,
        expectedHit: formulas.expectedHit.expanded,
        baseHit: formulas.baseHit.expanded,
        critChance: formulas.critChance.expanded,
        critMult: formulas.critMult.expanded,
        attackSpeed: formulas.attackSpeed.expanded,
      },
    },
    survival: {
      ...survival,
      resistances: ailments.resistances,
      formulas: {
        ehp: formulas.ehp.expanded,
        hpMax: formulas.hpMax.expanded,
        armor: formulas.armorMitigation.expanded,
        shield: formulas.shield.expanded,
        energyMax: formulas.energyMax.expanded,
        resistBurn: formulas.resistBurn.expanded,
        resistPoison: formulas.resistPoison.expanded,
        resistShock: formulas.resistShock.expanded,
      },
    },
    mobility: {
      ...mobility,
      formulas: {
        moveSpeed: formulas.moveSpeed.expanded,
        dodgeDistance: formulas.dodgeDistance.expanded,
        dodgeCooldown: formulas.dodgeCooldown.expanded,
      },
    },
    survivalPassives: passivesSummary(passives, {
      capacitorShield: survival.capacitorShield,
      overShield: survival.overShield,
      anyAilmentPressure: ailments.anyPressure,
      adrenalineActive,
    }),
    ailmentMastery: ailmentMastery(
      ailments,
      stats,
      ailmentSynergies(equipped, weaponClass, ailments.grounding),
    ),
    grantedSkills: resolveGrantedSkillPreview(equipped as EquippedOrSkillMap, {
      skillLoadout: input.skillLoadout,
      cooldownPct: mobility.cooldownPct,
      baseHit: offense.baseHit,
    }),
    formulas,
    radar: {
      base: radarValues({}, 0, level, weaponClass, false),
      build: radarValues(stats, weaponBase, level, weaponClass, hasWeapon),
    },
  };
}
