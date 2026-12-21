/**
 * Pure simulation Sector 01 Enemy Roster and Rare/Elite Affix definitions.
 *
 * Zero Three.js, zero DOM, zero wall-clock time or unseeded randomness.
 */

export const SECTOR1_ENEMY_KINDS = ['standin', 'runner', 'drone', 'enforcer', 'heretic'] as const;
export type Sector1EnemyKind = (typeof SECTOR1_ENEMY_KINDS)[number];

export type EnemyCombatRole = 'melee' | 'ranged';
export type EnemyTacticalRole = 'brawler' | 'flanker' | 'skirmisher' | 'bruiser' | 'artillery';

export interface EnemyArchetypeDef {
  readonly id: Sector1EnemyKind;
  readonly name: string;
  readonly role: EnemyCombatRole;
  readonly tacticalRole: EnemyTacticalRole;
  readonly hp: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly attackRange: number;
  /** Fixed simulation steps (1/60s) between completed attacks. */
  readonly attackCooldown: number;
  /** Fixed simulation steps (1/60s) of windup telegraph before attack executes. */
  readonly telegraphSteps: number;
  readonly aggroRadius: number;
  readonly knockback: number;
  readonly flying: boolean;
  /** Preferred minimum engagement distance for ranged units (0 for melee). */
  readonly keepMin: number;
  /** Preferred maximum engagement distance for ranged units (0 for melee). */
  readonly keepMax: number;
  readonly projectileSpeed: number;
  readonly projectileRadius: number;
  readonly silhouette: string;
  readonly baseColor: string;
}

/** Upper and lower sanity bounds for Sector 01 enemy stats. */
export const ENEMY_STAT_BOUNDS = {
  minHp: 5,
  maxHp: 500,
  minSpeed: 0.5,
  maxSpeed: 12,
  minDamage: 1,
  maxDamage: 100,
  minRange: 0.5,
  maxRange: 25,
  minTelegraphSteps: 10,
  minRangedTelegraphSteps: 30,
  maxTelegraphSteps: 120,
  minAggroRadius: 3,
  maxAggroRadius: 30,
  minCooldown: 10,
  maxCooldown: 240,
} as const;

export const ENEMY_ROSTER: Readonly<Record<Sector1EnemyKind, EnemyArchetypeDef>> = {
  standin: {
    id: 'standin',
    name: 'Proxy Frame',
    role: 'melee',
    tacticalRole: 'brawler',
    hp: 25,
    damage: 8,
    armor: 0,
    speed: 3.2,
    radius: 0.4,
    attackRange: 1.6,
    attackCooldown: 40,
    telegraphSteps: 20,
    aggroRadius: 9,
    knockback: 0.3,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'humanoid_standin',
    baseColor: '#d4d4d8',
  },
  runner: {
    id: 'runner',
    name: 'Runner',
    role: 'melee',
    tacticalRole: 'flanker',
    hp: 15,
    damage: 9,
    armor: 0,
    speed: 5.4,
    radius: 0.35,
    attackRange: 3.2,
    attackCooldown: 50,
    telegraphSteps: 18,
    aggroRadius: 10,
    knockback: 0.5,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'hunched_sprinter',
    baseColor: '#a1a1aa',
  },
  drone: {
    id: 'drone',
    name: 'Drone',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    hp: 10,
    damage: 6,
    armor: 0,
    speed: 4.2,
    radius: 0.35,
    attackRange: 9,
    attackCooldown: 70,
    telegraphSteps: 30,
    aggroRadius: 11,
    knockback: 0.2,
    flying: true,
    keepMin: 5,
    keepMax: 7,
    projectileSpeed: 14,
    projectileRadius: 0.25,
    silhouette: 'hover_orb',
    baseColor: '#71717a',
  },
  enforcer: {
    id: 'enforcer',
    name: 'Enforcer',
    role: 'melee',
    tacticalRole: 'bruiser',
    hp: 110,
    damage: 26,
    armor: 4,
    speed: 2.2,
    radius: 0.6,
    attackRange: 2.6,
    attackCooldown: 60,
    telegraphSteps: 36,
    aggroRadius: 9,
    knockback: 3,
    flying: false,
    keepMin: 0,
    keepMax: 0,
    projectileSpeed: 0,
    projectileRadius: 0,
    silhouette: 'heavy_shield_rig',
    baseColor: '#52525b',
  },
  heretic: {
    id: 'heretic',
    name: 'Signal Defector',
    role: 'ranged',
    tacticalRole: 'artillery',
    hp: 30,
    damage: 10,
    armor: 0,
    speed: 3.0,
    radius: 0.4,
    attackRange: 12,
    attackCooldown: 90,
    telegraphSteps: 36,
    aggroRadius: 12,
    knockback: 0.4,
    flying: false,
    keepMin: 7,
    keepMax: 10,
    projectileSpeed: 12,
    projectileRadius: 0.3,
    silhouette: 'robed_caster',
    baseColor: '#3f3f46',
  },
};

export const AFFIX_IDS = [
  'thermal_slag',
  'arc_conductor',
  'corrosive_leak',
  'armored_bulwark',
  'pack_commander',
  'volatile_sump',
] as const;
export type AffixId = (typeof AFFIX_IDS)[number];

export type AilmentKind = 'thermal_burn' | 'arc_shock' | 'corrosive_acid';

export interface AffixAilmentProfile {
  readonly kind: AilmentKind;
  readonly proximityRange: number;
  readonly proximityBuildupPerStep: number;
  readonly hitBuildup: number;
}

export interface AffixDef {
  readonly id: AffixId;
  readonly name: string;
  readonly description: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly radiusMult: number;
  readonly speedMult: number;
  readonly armorBonus: number;
  readonly rimColor: string;
  readonly icon: string;
  readonly badgeLabel: string;
  readonly lootTierBonus: number;
  readonly scripBonus: number;
  readonly ailment: AffixAilmentProfile | null;
  readonly rallyRadius: number;
  readonly allySpeedMult: number;
  readonly deathExplosionRadius: number;
  readonly deathExplosionDamageMult: number;
}

export const ELITE_STAT_MULTIPLIERS = {
  hp: 2.6,
  damage: 1.4,
  radius: 1.2,
} as const;

export const AFFIX_DEFS: Readonly<Record<AffixId, AffixDef>> = {
  thermal_slag: {
    id: 'thermal_slag',
    name: 'Thermal Slag',
    description: 'Radiates superheated slag that builds thermal burn on proximity and hit.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1,
    armorBonus: 0,
    rimColor: '#ff5a1f',
    icon: 'thermal_slag',
    badgeLabel: 'THERMAL',
    lootTierBonus: 1,
    scripBonus: 18,
    ailment: {
      kind: 'thermal_burn',
      proximityRange: 3.0,
      proximityBuildupPerStep: 0.5,
      hitBuildup: 18,
    },
    rallyRadius: 0,
    allySpeedMult: 1,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  arc_conductor: {
    id: 'arc_conductor',
    name: 'Arc-Charged',
    description: 'Crackles with high-voltage arcs that accumulate shock on proximity and hit.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1.05,
    armorBonus: 0,
    rimColor: '#38bdf8',
    icon: 'arc_charged',
    badgeLabel: 'ARC',
    lootTierBonus: 1,
    scripBonus: 18,
    ailment: {
      kind: 'arc_shock',
      proximityRange: 3.2,
      proximityBuildupPerStep: 0.4,
      hitBuildup: 16,
    },
    rallyRadius: 0,
    allySpeedMult: 1,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  corrosive_leak: {
    id: 'corrosive_leak',
    name: 'Corrosive Leak',
    description: 'Leaks industrial acid that erodes targets in close proximity and on strike.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1,
    armorBonus: 0,
    rimColor: '#84cc16',
    icon: 'corrosive_leak',
    badgeLabel: 'CORROSIVE',
    lootTierBonus: 1,
    scripBonus: 18,
    ailment: {
      kind: 'corrosive_acid',
      proximityRange: 2.6,
      proximityBuildupPerStep: 0.45,
      hitBuildup: 15,
    },
    rallyRadius: 0,
    allySpeedMult: 1,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  armored_bulwark: {
    id: 'armored_bulwark',
    name: 'Armored Carapace',
    description: 'Reinforced plating increases effective armor against incoming strikes.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 0.95,
    armorBonus: 8,
    rimColor: '#94a3b8',
    icon: 'armored_carapace',
    badgeLabel: 'ARMORED',
    lootTierBonus: 1,
    scripBonus: 20,
    ailment: null,
    rallyRadius: 0,
    allySpeedMult: 1,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  pack_commander: {
    id: 'pack_commander',
    name: 'Pack Commander',
    description: 'Emits a tactical rally aura that accelerates nearby squad allies.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1,
    armorBonus: 2,
    rimColor: '#f59e0b',
    icon: 'pack_commander',
    badgeLabel: 'COMMANDER',
    lootTierBonus: 1,
    scripBonus: 22,
    ailment: null,
    rallyRadius: 7.5,
    allySpeedMult: 1.15,
    deathExplosionRadius: 0,
    deathExplosionDamageMult: 0,
  },
  volatile_sump: {
    id: 'volatile_sump',
    name: 'Volatile Sump',
    description: 'Ruptures on death in a pressurized sump blast.',
    hpMult: ELITE_STAT_MULTIPLIERS.hp,
    damageMult: ELITE_STAT_MULTIPLIERS.damage,
    radiusMult: ELITE_STAT_MULTIPLIERS.radius,
    speedMult: 1,
    armorBonus: 0,
    rimColor: '#a855f7',
    icon: 'volatile_sump',
    badgeLabel: 'VOLATILE',
    lootTierBonus: 1,
    scripBonus: 20,
    ailment: null,
    rallyRadius: 0,
    allySpeedMult: 1,
    deathExplosionRadius: 3.5,
    deathExplosionDamageMult: 1.5,
  },
};

const AFFIX_ALIASES: Readonly<Record<string, AffixId>> = {
  thermal_slag: 'thermal_slag',
  'thermal slag': 'thermal_slag',
  arc_conductor: 'arc_conductor',
  'arc conductor': 'arc_conductor',
  'arc-charged': 'arc_conductor',
  arc_charged: 'arc_conductor',
  'arc charged': 'arc_conductor',
  corrosive_leak: 'corrosive_leak',
  'corrosive leak': 'corrosive_leak',
  armored_bulwark: 'armored_bulwark',
  'armored bulwark': 'armored_bulwark',
  armored_carapace: 'armored_bulwark',
  'armored carapace': 'armored_bulwark',
  pack_commander: 'pack_commander',
  'pack commander': 'pack_commander',
  volatile_sump: 'volatile_sump',
  'volatile sump': 'volatile_sump',
};

/** Resolves an affix id, display name, or alias case-insensitively. */
export function resolveAffix(affixKey: string): AffixDef | undefined {
  const normalized = affixKey.trim().toLowerCase();
  const id = AFFIX_ALIASES[normalized];
  return id ? AFFIX_DEFS[id] : undefined;
}

export interface ComputedEnemyStats {
  readonly hp: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: AffixDef | null;
}

/** Computes effective stats for an enemy archetype with optional elite/affix modifiers. */
export function computeEnemyStats(
  kind: Sector1EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedEnemyStats {
  const base = ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.12 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAffix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix ? resolvedAffix.damageMult : elite ? ELITE_STAT_MULTIPLIERS.damage : 1;
  const radiusMult = resolvedAffix ? resolvedAffix.radiusMult : elite ? ELITE_STAT_MULTIPLIERS.radius : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  return {
    hp: base.hp * levelScale * hpMult,
    damage: base.damage * levelScale * damageMult,
    armor: base.armor + armorBonus,
    speed: base.speed * speedMult,
    radius: base.radius * radiusMult,
    elite,
    affix: resolvedAffix,
  };
}
