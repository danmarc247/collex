/**
 * Pure simulation Campaign Enemy 12-Affix Progression & Spatial Anti-Clumping.
 *
 * Pure TypeScript: zero renderer imports, zero DOM access, zero ambient RNG,
 * and zero wall-clock timers.
 */

import {
  ACT2_AFFIX_DEFS,
  ACT2_AFFIX_IDS,
  type Act2AffixDef,
  type Act2AffixId,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
  resolveAct2Affix,
} from '../enemies/act2FoundryRoster';
import { createRng } from '../rng';

export const ENEMY_AFFIX_IDS = [
  'thermal_slag',
  'coolant_leak',
  'arc_capacitor',
  'overclocked_servos',
  'reactive_plating',
  'shield_projector',
  'kinetic_suppressor',
  'split_volley',
  'signal_jammer',
  'vampiric_siphon',
  'phase_flicker',
  'volatile_core',
] as const;

export type EnemyAffixId = (typeof ENEMY_AFFIX_IDS)[number];

export type EnemyAffixAilment = 'burn' | 'poison' | 'shock';

export type EnemyAffixCategory = 'common' | 'rare' | 'boss';

export interface EnemyAffixDef {
  readonly id: EnemyAffixId;
  readonly label: string;
  readonly shortTag: string;
  readonly accentHex: string;
  readonly description: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly speedMult: number;
  readonly armorBonus: number;
  readonly ailment?: EnemyAffixAilment;
}

export const ENEMY_AFFIX_POOL: Readonly<Record<EnemyAffixId, EnemyAffixDef>> = Object.freeze({
  thermal_slag: Object.freeze({
    id: 'thermal_slag',
    label: 'Thermal Slag',
    shortTag: 'SLAG',
    accentHex: '#FF6B35',
    description: 'Superheated slag rounds ignite targets on hit with burn buildup.',
    hpMult: 1.05,
    damageMult: 1.12,
    speedMult: 1.0,
    armorBonus: 0,
    ailment: 'burn',
  }),
  coolant_leak: Object.freeze({
    id: 'coolant_leak',
    label: 'Coolant Leak',
    shortTag: 'LEAK',
    accentHex: '#52D17A',
    description: 'Ruptured coolant conduits vent toxic mist that inflicts poison buildup.',
    hpMult: 1.1,
    damageMult: 1.08,
    speedMult: 1.0,
    armorBonus: 0,
    ailment: 'poison',
  }),
  arc_capacitor: Object.freeze({
    id: 'arc_capacitor',
    label: 'Arc Capacitor',
    shortTag: 'ARC',
    accentHex: '#4CC9F0',
    description: 'Overcharged discharge coils deliver shock buildup on strikes.',
    hpMult: 1.0,
    damageMult: 1.14,
    speedMult: 1.05,
    armorBonus: 0,
    ailment: 'shock',
  }),
  overclocked_servos: Object.freeze({
    id: 'overclocked_servos',
    label: 'Overclocked Servos',
    shortTag: 'OCLK',
    accentHex: '#FFD166',
    description: 'Limiting governors removed for high-velocity pursuit and faster attacks.',
    hpMult: 1.0,
    damageMult: 1.1,
    speedMult: 1.28,
    armorBonus: 0,
  }),
  reactive_plating: Object.freeze({
    id: 'reactive_plating',
    label: 'Reactive Plating',
    shortTag: 'RACT',
    accentHex: '#E07A5F',
    description: 'Explosive-reactive armor plates absorb incoming impact and harden defenses.',
    hpMult: 1.22,
    damageMult: 1.0,
    speedMult: 0.95,
    armorBonus: 18,
  }),
  shield_projector: Object.freeze({
    id: 'shield_projector',
    label: 'Shield Projector',
    shortTag: 'SHLD',
    accentHex: '#72EFDD',
    description: 'Projects a regenerating kinetic barrier around the chassis.',
    hpMult: 1.32,
    damageMult: 1.0,
    speedMult: 1.0,
    armorBonus: 8,
  }),
  kinetic_suppressor: Object.freeze({
    id: 'kinetic_suppressor',
    label: 'Kinetic Suppressor',
    shortTag: 'SUPP',
    accentHex: '#9D8DF1',
    description: 'Dampening field blunts ballistic and melee impact damage.',
    hpMult: 1.15,
    damageMult: 1.06,
    speedMult: 0.98,
    armorBonus: 14,
  }),
  split_volley: Object.freeze({
    id: 'split_volley',
    label: 'Split Volley',
    shortTag: 'SPLT',
    accentHex: '#F77F00',
    description: 'Refracts weapon output into a wider multi-projectile spread.',
    hpMult: 1.05,
    damageMult: 1.16,
    speedMult: 1.02,
    armorBonus: 0,
  }),
  signal_jammer: Object.freeze({
    id: 'signal_jammer',
    label: 'Signal Jammer',
    shortTag: 'JAM',
    accentHex: '#B5179E',
    description: 'Broadcasts interference bursts that disrupt targeting and energy recovery.',
    hpMult: 1.1,
    damageMult: 1.05,
    speedMult: 1.04,
    armorBonus: 4,
  }),
  vampiric_siphon: Object.freeze({
    id: 'vampiric_siphon',
    label: 'Vampiric Siphon',
    shortTag: 'SIPH',
    accentHex: '#E63946',
    description: 'Harvests structural integrity from struck targets to repair itself.',
    hpMult: 1.18,
    damageMult: 1.14,
    speedMult: 1.05,
    armorBonus: 0,
  }),
  phase_flicker: Object.freeze({
    id: 'phase_flicker',
    label: 'Phase Flicker',
    shortTag: 'PHSE',
    accentHex: '#A8DADC',
    description: 'Short-range phase micro-shifts evade sustained fire and reposition rapidly.',
    hpMult: 1.08,
    damageMult: 1.08,
    speedMult: 1.22,
    armorBonus: 4,
  }),
  volatile_core: Object.freeze({
    id: 'volatile_core',
    label: 'Volatile Core',
    shortTag: 'VOLT',
    accentHex: '#FF2442',
    description: 'Unstable reactor core detonates in a thermal blast upon destruction.',
    hpMult: 1.12,
    damageMult: 1.2,
    speedMult: 1.08,
    armorBonus: 0,
    ailment: 'burn',
  }),
});

export const CAMPAIGN_AFFIX_MIN_SEPARATION_M = 8.0;
export const CAMPAIGN_AFFIX_CLUSTER_RADIUS_M = 10.0;
export const CAMPAIGN_AFFIX_MAX_PER_CLUSTER = 2;

/** Traits that enemies of Sector I never get: the start of the game stays gentle. Spec: combat-fairness. */
export const SECTOR1_BARRED_AFFIXES: readonly EnemyAffixId[] = ['volatile_core'];

export interface RollEnemyAffixesInput {
  /** Traits this place does not have; the next one of the same draw takes their place. */
  readonly barred?: readonly EnemyAffixId[];
  readonly seed: number;
  readonly enemyId: number | string;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

export interface CampaignAffixSpawnInput {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
  readonly category: EnemyAffixCategory;
  readonly unitLevel: number;
}

export interface CampaignAffixAssignment {
  readonly id: number | string;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
}

function normalizeLevel(unitLevel: number): number {
  if (!Number.isFinite(unitLevel)) return 1;
  return Math.max(1, Math.floor(unitLevel));
}

function clampUnitRoll(roll01: number): number {
  if (!Number.isFinite(roll01) || roll01 <= 0) return 0;
  if (roll01 >= 1) return 1 - Number.EPSILON;
  return roll01;
}

function mixInt(hash: number, value: number): number {
  const v = Number.isFinite(value) ? value | 0 : 0;
  let h = hash ^ (v & 0xff);
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 8) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 16) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 24) & 0xff;
  return Math.imul(h, 0x01000193);
}

function mixField(hash: number, value: string | number): number {
  if (typeof value === 'number') {
    return mixInt(mixInt(hash, 1), value);
  }
  let h = mixInt(hash, 2);
  h = mixInt(h, value.length);
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h;
}

function hashAffixSeed(seed: number, enemyId: number | string): number {
  let h = 0x811c9dc5;
  h = mixInt(h, seed);
  h = mixField(h, 'enemy_affixes');
  h = mixField(h, enemyId);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h | 0;
}

/**
 * Determines how many affixes an enemy receives given its unit level, category,
 * and a uniform roll in `[0, 1)`.
 */
export function rollEnemyAffixCount(unitLevel: number, category: EnemyAffixCategory, roll01: number): number {
  if (category === 'boss') return 0;

  const level = normalizeLevel(unitLevel);
  const roll = clampUnitRoll(roll01);

  if (category === 'rare') {
    if (level <= 9) return 0;
    if (level <= 19) return 1;
    if (level <= 29) {
      const twoAffixChance = 0.25 + ((level - 20) / 9) * 0.3;
      return roll < twoAffixChance ? 2 : 1;
    }
    const threeAffixChance = Math.min(0.55, 0.25 + (level - 30) * 0.02);
    return roll < threeAffixChance ? 3 : 2;
  }

  // Common enemy progression.
  if (level <= 1) return 0;
  if (level <= 14) {
    const oneAffixChance = 0.04 + ((level - 2) / 12) * 0.05;
    return roll < oneAffixChance ? 1 : 0;
  }
  if (level <= 29) {
    const oneAffixChance = 0.1 + ((level - 15) / 14) * 0.04;
    return roll < oneAffixChance ? 1 : 0;
  }

  const twoAffixChance = 0.025;
  const oneAffixChance = 0.14;
  if (roll < twoAffixChance) return 2;
  if (roll < twoAffixChance + oneAffixChance) return 1;
  return 0;
}

/**
 * Deterministically selects `count` unique affixes from `ENEMY_AFFIX_IDS`
 * using Fisher-Yates shuffle over a seeded PRNG.
 */
export function rollEnemyAffixes(input: RollEnemyAffixesInput): readonly EnemyAffixId[] {
  const rng = createRng(hashAffixSeed(input.seed, input.enemyId));
  const roll01 = rng.next();
  const count = rollEnemyAffixCount(input.unitLevel, input.category, roll01);
  if (count <= 0) return [];

  const clampedCount = Math.min(count, ENEMY_AFFIX_IDS.length);
  const pool: EnemyAffixId[] = [...ENEMY_AFFIX_IDS];
  rng.shuffle(pool);
  return pool.filter((id) => !input.barred?.includes(id)).slice(0, clampedCount);
}

interface AcceptedAffixedSpawn {
  readonly x: number;
  readonly z: number;
  readonly category: EnemyAffixCategory;
  clusterCount: number;
}

function sanitizeCoord(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Assigns campaign affixes deterministically across a spawn batch while enforcing
 * spatial anti-clumping:
 * 1. Rares are processed before Commons so Rares retain priority.
 * 2. Affixed Commons enforce at least `CAMPAIGN_AFFIX_MIN_SEPARATION_M` (8.0 m)
 *    between one another.
 * 3. No affixed enemy may have more than `CAMPAIGN_AFFIX_MAX_PER_CLUSTER` (2) total
 *    affixed enemies within `CAMPAIGN_AFFIX_CLUSTER_RADIUS_M` (10.0 m).
 */
export function assignCampaignAffixesWithAntiClumping(
  spawns: readonly CampaignAffixSpawnInput[],
  seed: number,
  barred: readonly EnemyAffixId[] = [],
): CampaignAffixAssignment[] {
  const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
  const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;

  const baseAffixes = spawns.map((spawn) =>
    rollEnemyAffixes({
      barred,
      seed,
      enemyId: spawn.id,
      unitLevel: spawn.unitLevel,
      category: spawn.category,
    }),
  );

  const results: CampaignAffixAssignment[] = spawns.map((spawn) => ({
    id: spawn.id,
    category: spawn.category,
    affixes: [],
    strippedByAntiClump: false,
  }));

  const rareIndices: number[] = [];
  const commonIndices: number[] = [];
  for (let i = 0; i < spawns.length; i++) {
    const spawn = spawns[i];
    const rolled = baseAffixes[i];
    if (!spawn || !rolled || rolled.length === 0) continue;
    if (spawn.category === 'rare') {
      rareIndices.push(i);
    } else if (spawn.category === 'common') {
      commonIndices.push(i);
    }
  }

  const orderedIndices = [...rareIndices, ...commonIndices];
  const accepted: AcceptedAffixedSpawn[] = [];

  for (const index of orderedIndices) {
    const spawn = spawns[index];
    const rolled = baseAffixes[index];
    if (!spawn || !rolled || rolled.length === 0) continue;

    const cx = sanitizeCoord(spawn.x);
    const cz = sanitizeCoord(spawn.z);
    const nearbyAccepted: AcceptedAffixedSpawn[] = [];
    let blocked = false;

    for (const existing of accepted) {
      const dx = cx - existing.x;
      const dz = cz - existing.z;
      const distSq = dx * dx + dz * dz;

      if (spawn.category === 'common' && existing.category === 'common' && distSq < minSepSq) {
        blocked = true;
        break;
      }

      if (distSq <= clusterRadiusSq) {
        if (existing.clusterCount >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
          blocked = true;
          break;
        }
        nearbyAccepted.push(existing);
      }
    }

    if (!blocked && nearbyAccepted.length >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
      blocked = true;
    }

    if (blocked) {
      results[index] = {
        id: spawn.id,
        category: spawn.category,
        affixes: [],
        strippedByAntiClump: true,
      };
      continue;
    }

    for (const nearby of nearbyAccepted) {
      nearby.clusterCount += 1;
    }
    accepted.push({
      x: cx,
      z: cz,
      category: spawn.category,
      clusterCount: 1 + nearbyAccepted.length,
    });
    results[index] = {
      id: spawn.id,
      category: spawn.category,
      affixes: rolled,
      strippedByAntiClump: false,
    };
  }

  return results;
}

// ============================================================================
// Sector 2 (Act II Foundry) Pack Affix Bridge
// ============================================================================

export {
  ACT2_AFFIX_DEFS,
  ACT2_AFFIX_IDS,
  type Act2AffixDef,
  type Act2AffixId,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
  resolveAct2Affix,
};

export const ACT2_RARE_AFFIX_MIN_LEVEL = 10;

export const ACT2_AFFIX_TO_CAMPAIGN: Readonly<Record<Act2AffixId, EnemyAffixId>> = Object.freeze({
  volatile: 'volatile_core',
  vampiric: 'vampiric_siphon',
  shielded: 'shield_projector',
  phased: 'phase_flicker',
  ferrofluid_surge: 'reactive_plating',
  thermal_crucible: 'thermal_slag',
});

export const CAMPAIGN_TO_ACT2_AFFIX: Readonly<Record<EnemyAffixId, Act2AffixId>> = Object.freeze({
  volatile_core: 'volatile',
  vampiric_siphon: 'vampiric',
  shield_projector: 'shielded',
  phase_flicker: 'phased',
  reactive_plating: 'ferrofluid_surge',
  kinetic_suppressor: 'ferrofluid_surge',
  overclocked_servos: 'ferrofluid_surge',
  thermal_slag: 'thermal_crucible',
  coolant_leak: 'thermal_crucible',
  arc_capacitor: 'thermal_crucible',
  split_volley: 'thermal_crucible',
  signal_jammer: 'thermal_crucible',
});

/** Maps rolled 12-affix campaign IDs to unique Act II Foundry affix IDs. */
export function resolveAct2AffixesFromCampaign(affixes: readonly EnemyAffixId[]): Act2AffixId[] {
  const out: Act2AffixId[] = [];
  for (const id of affixes) {
    const mapped = CAMPAIGN_TO_ACT2_AFFIX[id];
    if (mapped && !out.includes(mapped)) {
      out.push(mapped);
    }
  }
  return out;
}

/** True once unitLevel meets the Sector 2 Lv 10 Rare affix activation threshold. */
export function isAct2RareAffixThresholdMet(unitLevel: number): boolean {
  return normalizeLevel(unitLevel) >= ACT2_RARE_AFFIX_MIN_LEVEL;
}
