import type { Stats, WeaponClass } from '../items';
import { type Affix, type InventoryState, ITEM_SLOTS, isConditional, itemEffects } from '../items';
import {
  attackPhaseSteps,
  sheetCritChance,
  sheetCritMult,
  sheetWeaponDamage,
  skillCooldownSteps,
} from '../sheetNumbers';
import { SHEARING, WEAPONS } from '../tuning';
import { buildSheet } from './buildSheet';
import type { ChassisProfileId } from './chassisProfiles';
import { maxHpFor } from './rating';
import { SKILL_DEFS, type SkillDef, type SkillId } from './skills';

/**
 * What a build does in combat, without a world: the numbers of the character sheet, the item comparison
 * and the skill tooltips. It uses the formulas of the fight itself (`sheetNumbers`, the weapon and skill
 * tables). A target without defence and a player without a kill streak are assumed, and conditional
 * bonuses are left out: `conditionalAffixes` lists those.
 */
export interface LoadoutPreview {
  readonly stats: Stats;
  readonly weaponClass: WeaponClass;
  /** Weapon damage before the weapon's own pattern: what skills multiply. */
  readonly weaponDamage: number;
  /** Average number over a target for one hit that is no crit. */
  readonly hit: number;
  /** The same with crits counted in. */
  readonly averageHit: number;
  /** Hits of one attack when all of them land: pellets, or the parts of a shearing strike. */
  readonly hitsPerAttack: number;
  readonly attacksPerSecond: number;
  /** Against one target, with every hit landing and the attack held. */
  readonly dps: number;
  readonly critChance: number;
  readonly critMult: number;
  readonly maxHp: number;
  readonly armor: number;
}

export type Equipped = InventoryState['equipped'];
/** Permanent bonus of the finale. */
export type LoadoutCatalysts = InventoryState['sovereignCatalysts'];

const STEPS_PER_SECOND = 60;
const COMBO = [0, 1, 2] as const;
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export function previewLoadout(
  equipped: Equipped,
  level: number,
  profileId: ChassisProfileId,
  catalysts?: LoadoutCatalysts,
): LoadoutPreview {
  const stats = buildSheet(equipped, level, profileId, catalysts);
  const weaponClass = equipped.weapon?.weaponClass ?? 'baton';
  const W = WEAPONS[weaponClass];
  const weaponDamage = sheetWeaponDamage(stats, level, weaponClass, equipped.weapon !== null);
  const critChance = sheetCritChance(stats);
  const critMult = sheetCritMult(stats);
  const critFactor = 1 + critChance * (critMult - 1);

  // Shearing splits melee strikes; only the first part can crit.
  const shearing = !W.projectile && itemEffects(equipped).includes('chromatic_shearing');
  const hitsPerAttack = W.projectile?.count ?? (shearing ? SHEARING.hits : 1);
  const share = W.projectile?.share ?? (shearing ? SHEARING.share : 1);
  const hitCritFactor = shearing ? (critFactor + SHEARING.hits - 1) / SHEARING.hits : critFactor;

  const hit = weaponDamage * share * mean(W.mult);
  const averageHit = hit * hitCritFactor;
  const speedPct = stats.attackSpeedPct ?? 0;
  const attackSteps = mean(
    COMBO.map((k) =>
      [W.windup[k], W.active[k], W.recover[k]].reduce((sum, s) => sum + attackPhaseSteps(s, speedPct), 0),
    ),
  );
  const attacksPerSecond = STEPS_PER_SECOND / attackSteps;
  return {
    stats,
    weaponClass,
    weaponDamage,
    hit,
    averageHit,
    hitsPerAttack,
    attacksPerSecond,
    dps: averageHit * hitsPerAttack * attacksPerSecond,
    critChance,
    critMult,
    maxHp: maxHpFor(level, stats.retention ?? 0),
    armor: Math.max(0, stats.armor ?? 0),
  };
}

/** Affixes of a build that only count under a condition, so no number above contains them. */
export function conditionalAffixes(equipped: Equipped): Affix[] {
  return ITEM_SLOTS.flatMap((slot) => equipped[slot]?.affixes.filter((a) => isConditional(a.id)) ?? []);
}

export interface SkillPreview {
  /** Average number over one target for one hit that is no crit. */
  readonly hit: number;
  /** The same with crits counted in. */
  readonly averageHit: number;
  /** Hits on one target that stays in reach for the whole cast. */
  readonly hitsPerCast: number;
  /** Against one target, cast again as soon as the cooldown allows. */
  readonly dps: number;
  readonly cooldownSteps: number;
  readonly energyCost: number;
}

/** Fields of a skill that decide its numbers. */
export type SkillNumbersDef = Pick<
  SkillDef,
  | 'damageMult'
  | 'cooldownSteps'
  | 'energyCost'
  | 'channeled'
  | 'activeSteps'
  | 'tickIntervalSteps'
  | 'windupSteps'
  | 'recoverySteps'
  | 'delivery'
  | 'lastsSteps'
>;

export function previewSkill(loadout: LoadoutPreview, skill: SkillId | SkillNumbersDef): SkillPreview {
  const def = typeof skill === 'string' ? SKILL_DEFS[skill] : skill;
  const hit = loadout.weaponDamage * def.damageMult;
  const averageHit = hit * (1 + loadout.critChance * (loadout.critMult - 1));
  const tick = def.tickIntervalSteps ?? 6;
  const pulses = def.delivery === 'zone' ? Math.floor((def.lastsSteps ?? 0) / tick) : 1;
  const landed = def.channeled ? Math.ceil(def.activeSteps / tick) : pulses;
  const hitsPerCast = def.damageMult > 0 ? landed : 0;
  const cooldownSteps = skillCooldownSteps(loadout.stats, def.cooldownSteps);
  const castSteps = def.windupSteps + def.activeSteps + def.recoverySteps;
  return {
    hit,
    averageHit,
    hitsPerCast,
    dps: (averageHit * hitsPerCast * STEPS_PER_SECOND) / Math.max(cooldownSteps, castSteps),
    cooldownSteps,
    energyCost: def.energyCost,
  };
}
