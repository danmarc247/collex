import { trait } from 'koota';
import type { ComboDetonationDef, ComboDetonationId, EnemyAilmentDef, EnemyAilmentId } from './types';

export const VolatileSlagCloud = trait({
  x: 0,
  z: 0,
  radius: 3.5,
  remainingSteps: 180,
  tickTimer: 30,
  tickIntervalSteps: 30,
  damagePerTick: 6,
  sourceEntity: 0,
});

export const ENEMY_AILMENT_RESIST_BOUNDS = {
  minMult: 0.1,
  maxMult: 1.5,
} as const;

export const SHATTER_IMPACT_THRESHOLD = 20;

/** Minimum Unit Level that unlocks cross-ailment combo detonations in any zone. */
export const AILMENT_COMBO_UNLOCK_LEVEL = 7;

const SECTOR2_PLUS_SCENES: ReadonlySet<string> = new Set(['foundry', 'stacks']);
const SECTOR2_PLUS_TILESETS: ReadonlySet<string> = new Set([
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
  'bloom_gallery',
  'triptych_monolith',
  'polarized_prism',
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
  'wet_room_finale',
]);

/**
 * Deterministic progression gate for cross-ailment combo detonations.
 * Returns `true` when Unit Level >= 7 or when fighting in a Sector 2+ combat zone
 * (`foundry`, `stacks`, or a Sector 2+ tileset); returns `false` for Lv 1–6 in Sector 1.
 */
export function areAilmentCombosUnlocked(level: number, sceneId?: string, tilesetId?: string): boolean {
  if (Number.isFinite(level) && level >= AILMENT_COMBO_UNLOCK_LEVEL) return true;
  if (sceneId !== undefined && SECTOR2_PLUS_SCENES.has(sceneId)) return true;
  if (tilesetId !== undefined && SECTOR2_PLUS_TILESETS.has(tilesetId)) return true;
  return false;
}

export const ENEMY_AILMENT_DEFS: Readonly<Record<EnemyAilmentId, EnemyAilmentDef>> = {
  burn: {
    id: 'burn',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 240,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 4,
    moveSpeedMult: 1,
    actionSpeedMult: 1,
    incomingDamageMultPerStack: 0,
    incomingDamageMultCap: 1,
    immunitySteps: 0,
  },
  poison: {
    id: 'poison',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 300,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 3,
    moveSpeedMult: 1,
    actionSpeedMult: 1,
    incomingDamageMultPerStack: 0,
    incomingDamageMultCap: 1,
    immunitySteps: 0,
  },
  shock: {
    id: 'shock',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 240,
    maxStacks: 3,
    tickIntervalSteps: 40,
    dotPerStack: 0,
    moveSpeedMult: 1,
    actionSpeedMult: 1,
    incomingDamageMultPerStack: 0.2,
    incomingDamageMultCap: 1.6,
    immunitySteps: 0,
  },
  cryo: {
    id: 'cryo',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 240,
    maxStacks: 1,
    tickIntervalSteps: 30,
    dotPerStack: 0,
    moveSpeedMult: 0.5,
    actionSpeedMult: 0.5,
    incomingDamageMultPerStack: 0,
    incomingDamageMultCap: 1,
    immunitySteps: 0,
  },
};

export const COMBO_DETONATION_DEFS: Readonly<Record<ComboDetonationId, ComboDetonationDef>> = {
  overload: {
    id: 'overload',
    label: 'Overload',
    pair: ['burn', 'shock'],
    aoeRadius: 4.5,
    cooldownSteps: 120,
    baseDamage: 32,
    healthScalePct: 0,
    secondaryShare: 1,
    cloudDurationSteps: 0,
    cloudTickIntervalSteps: 0,
    cloudDamagePerTick: 0,
    vulnerabilityBonus: 0,
    vulnerabilityDurationSteps: 0,
  },
  volatile_slag: {
    id: 'volatile_slag',
    label: 'Volatile Slag',
    pair: ['poison', 'burn'],
    aoeRadius: 3.5,
    cooldownSteps: 150,
    baseDamage: 16,
    healthScalePct: 0,
    secondaryShare: 0,
    cloudDurationSteps: 180,
    cloudTickIntervalSteps: 30,
    cloudDamagePerTick: 6,
    vulnerabilityBonus: 0,
    vulnerabilityDurationSteps: 0,
  },
  thermal_shock: {
    id: 'thermal_shock',
    label: 'Thermal Shock',
    pair: ['burn', 'cryo'],
    aoeRadius: 3.5,
    cooldownSteps: 120,
    baseDamage: 28,
    healthScalePct: 0,
    secondaryShare: 0.75,
    cloudDurationSteps: 0,
    cloudTickIntervalSteps: 0,
    cloudDamagePerTick: 0,
    vulnerabilityBonus: 0,
    vulnerabilityDurationSteps: 0,
  },
  corrosive_melt: {
    id: 'corrosive_melt',
    label: 'Corrosive Melt',
    pair: ['poison', 'shock'],
    aoeRadius: 3.0,
    cooldownSteps: 120,
    baseDamage: 22,
    healthScalePct: 0,
    secondaryShare: 0.75,
    cloudDurationSteps: 0,
    cloudTickIntervalSteps: 0,
    cloudDamagePerTick: 0,
    vulnerabilityBonus: 0.35,
    vulnerabilityDurationSteps: 180,
  },
  shatter: {
    id: 'shatter',
    label: 'Shatter',
    pair: ['cryo', 'impact'],
    aoeRadius: 2.5,
    cooldownSteps: 90,
    baseDamage: 18,
    healthScalePct: 0.25,
    secondaryShare: 0.5,
    cloudDurationSteps: 0,
    cloudTickIntervalSteps: 0,
    cloudDamagePerTick: 0,
    vulnerabilityBonus: 0,
    vulnerabilityDurationSteps: 0,
  },
};
