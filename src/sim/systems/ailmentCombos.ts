import { type Entity, trait } from 'koota';
import type { Sim } from '../sim';
import { Corpse, Enemy, Health, Position } from '../traits';
import type { ApplyEnemyAilmentOptions } from './ailmentOptions';
import { limitDamageBonus, limitHealthCombo, limitSlow } from './bossAilmentLimits';
import { opensCore } from './finaleHold';
import { clamp, emit, must, type SimInternal } from './internal';

export type { ApplyEnemyAilmentOptions } from './ailmentOptions';

/** Enemy elemental ailment identifiers. */
export type EnemyAilmentId = 'burn' | 'poison' | 'shock' | 'cryo';

export const ENEMY_AILMENT_IDS: readonly EnemyAilmentId[] = ['burn', 'poison', 'shock', 'cryo'] as const;

/** Trigger kinds capable of participating in elemental combo detonations. */
export type ComboTriggerKind = EnemyAilmentId | 'impact';

/** Cross-elemental combo detonation identifiers. */
export type ComboDetonationId = 'thermal_shock' | 'overload' | 'volatile_slag' | 'corrosive_melt' | 'shatter';

export const COMBO_DETONATION_IDS: readonly ComboDetonationId[] = [
  'overload',
  'volatile_slag',
  'thermal_shock',
  'corrosive_melt',
  'shatter',
] as const;

export interface EnemyAilmentDef {
  readonly id: EnemyAilmentId;
  readonly threshold: number;
  readonly decayPerStep: number;
  readonly decayDelaySteps: number;
  readonly durationSteps: number;
  readonly maxStacks: number;
  readonly tickIntervalSteps: number;
  readonly dotPerStack: number;
  readonly moveSpeedMult: number;
  readonly actionSpeedMult: number;
  readonly incomingDamageMultPerStack: number;
  readonly incomingDamageMultCap: number;
  readonly immunitySteps: number;
}

export interface ComboDetonationDef {
  readonly id: ComboDetonationId;
  readonly label: string;
  readonly pair: readonly [EnemyAilmentId, ComboTriggerKind];
  readonly aoeRadius: number;
  readonly cooldownSteps: number;
  readonly baseDamage: number;
  readonly healthScalePct: number;
  readonly secondaryShare: number;
  readonly cloudDurationSteps: number;
  readonly cloudTickIntervalSteps: number;
  readonly cloudDamagePerTick: number;
  readonly vulnerabilityBonus: number;
  readonly vulnerabilityDurationSteps: number;
}

export interface EnemyAilmentSlot {
  buildup: number;
  active: boolean;
  stacks: number;
  remainingSteps: number;
  tickTimer: number;
  immunitySteps: number;
  sinceBuildupSteps: number;
}

export interface EnemyAilmentRecord {
  slots: Record<EnemyAilmentId, EnemyAilmentSlot>;
  resists: Record<EnemyAilmentId, number>;
  comboCooldowns: Record<ComboDetonationId, number>;
  corrosiveMeltSteps: number;
  corrosiveMeltBonus: number;
}

export interface EnemyAilmentSnapshotEntry {
  active: boolean;
  buildup: number;
  threshold: number;
  stacks: number;
  remainingSteps: number;
  immunitySteps: number;
}

export interface EnemyAilmentsSnapshot {
  ailments: Record<EnemyAilmentId, EnemyAilmentSnapshotEntry>;
  comboCooldowns: Record<ComboDetonationId, number>;
  moveSpeedMult: number;
  actionSpeedMult: number;
  incomingDamageMult: number;
  corrosiveMeltSteps: number;
}

export interface ComboDetonationResult {
  combo: ComboDetonationId;
  label: string;
  entity: number;
  trigger: ComboTriggerKind;
  consumed: readonly EnemyAilmentId[];
  x: number;
  z: number;
  radius: number;
  damage: number;
  affectedEntities: number[];
  cooldownSteps: number;
  cloudEntity?: number;
}

export interface ApplyEnemyAilmentResult {
  applied: boolean;
  activated: boolean;
  buildup: number;
  stacks: number;
  combo: ComboDetonationResult | null;
}

export interface VolatileSlagCloudSnapshot {
  entity: number;
  x: number;
  z: number;
  radius: number;
  remainingSteps: number;
  tickTimer: number;
  damagePerTick: number;
  sourceEntity: number;
}

export type EnemyAilmentSimEvent =
  | {
      type: 'enemyAilmentBuildup';
      entity: number;
      ailment: EnemyAilmentId;
      buildup: number;
      threshold: number;
      source?: string;
    }
  | {
      type: 'enemyAilmentApply';
      entity: number;
      ailment: EnemyAilmentId;
      stacks: number;
      durationSteps: number;
    }
  | {
      type: 'enemyAilmentTick';
      entity: number;
      ailment: EnemyAilmentId;
      stacks: number;
      damage: number;
    }
  | {
      type: 'enemyAilmentExpire';
      entity: number;
      ailment: EnemyAilmentId;
    }
  | ({ type: 'ailmentCombo' } & ComboDetonationResult)
  | {
      type: 'slagCloudSpawn';
      cloudEntity: number;
      sourceEntity: number;
      x: number;
      z: number;
      radius: number;
      durationSteps: number;
      damagePerTick: number;
    }
  | {
      type: 'slagCloudTick';
      cloudEntity: number;
      x: number;
      z: number;
      radius: number;
      damage: number;
      affectedEntities: number[];
    }
  | {
      type: 'slagCloudExpire';
      cloudEntity: number;
      x: number;
      z: number;
    };

/** Persistent corrosive/thermal AoE hazard spawned by Poison + Burn Volatile Slag combos. */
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

export interface AilmentCombatHooks {
  wakePack: (sim: SimInternal, pack: number) => void;
  killEnemy: (sim: SimInternal, enemy: Entity, crit: boolean) => void;
}

let combatHooks: AilmentCombatHooks | null = null;

/** Registers combat lifecycle hooks (`wakePack`, `killEnemy`) without introducing a circular module import. */
export function registerAilmentCombatHooks(hooks: AilmentCombatHooks): void {
  combatHooks = hooks;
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

interface EnemyAilmentWorldState {
  enemies: Map<Entity, EnemyAilmentRecord>;
}

const worldEnemyAilments = new WeakMap<object, EnemyAilmentWorldState>();

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const r2 = (v: number): number => Math.round(v * 100) / 100;

function emptySlot(): EnemyAilmentSlot {
  return {
    buildup: 0,
    active: false,
    stacks: 0,
    remainingSteps: 0,
    tickTimer: 0,
    immunitySteps: 0,
    sinceBuildupSteps: 0,
  };
}

function createEnemyAilmentRecord(): EnemyAilmentRecord {
  return {
    slots: {
      burn: emptySlot(),
      poison: emptySlot(),
      shock: emptySlot(),
      cryo: emptySlot(),
    },
    resists: {
      burn: 0,
      poison: 0,
      shock: 0,
      cryo: 0,
    },
    comboCooldowns: {
      overload: 0,
      volatile_slag: 0,
      thermal_shock: 0,
      corrosive_melt: 0,
      shatter: 0,
    },
    corrosiveMeltSteps: 0,
    corrosiveMeltBonus: 0,
  };
}

function getWorldState(sim: Sim): EnemyAilmentWorldState {
  let state = worldEnemyAilments.get(sim.world);
  if (!state) {
    state = { enemies: new Map() };
    worldEnemyAilments.set(sim.world, state);
  }
  return state;
}

function emitEnemyAilment(sim: Sim, ev: EnemyAilmentSimEvent): void {
  emit(sim, ev as unknown as Parameters<typeof emit>[1]);
}

function isLivingEnemy(sim: Sim, enemy: Entity): boolean {
  if (!sim.world.has(enemy) || !enemy.has(Enemy) || !enemy.has(Health) || !enemy.has(Position)) {
    return false;
  }
  const h = enemy.get(Health);
  return h !== undefined && h.hp > 0;
}

/** Returns the enemy's ailment tracker record, initializing it on first access. */
export function getEnemyAilmentState(sim: Sim, enemy: Entity): EnemyAilmentRecord {
  const ws = getWorldState(sim);
  let rec = ws.enemies.get(enemy);
  if (!rec) {
    rec = createEnemyAilmentRecord();
    ws.enemies.set(enemy, rec);
  }
  return rec;
}

/** Sets per-element resistance percentages (e.g. 50 = 50% buildup reduction) on an enemy. */
export function setEnemyAilmentResists(
  sim: Sim,
  enemy: Entity,
  resists: Partial<Record<EnemyAilmentId, number>>,
): void {
  const rec = getEnemyAilmentState(sim, enemy);
  for (const id of ENEMY_AILMENT_IDS) {
    const val = resists[id];
    if (typeof val === 'number' && Number.isFinite(val)) {
      rec.resists[id] = val;
    }
  }
}

/** Clears all enemy ailment records and destroys active Volatile Slag cloud entities in the world. */
export function resetEnemyAilments(sim: Sim): void {
  getWorldState(sim).enemies.clear();
  for (const cloud of [...sim.world.query(VolatileSlagCloud)]) {
    if (sim.world.has(cloud)) cloud.destroy();
  }
}

function clearSlot(slot: EnemyAilmentSlot): void {
  slot.buildup = 0;
  slot.active = false;
  slot.stacks = 0;
  slot.remainingSteps = 0;
  slot.tickTimer = 0;
  slot.sinceBuildupSteps = 0;
}

/**
 * Applies deterministic elemental/combo damage directly to a living enemy, emitting `hit`,
 * waking its pack if asleep, and transitioning to a corpse if fatal.
 */
function applyElementalDamage(sim: SimInternal, enemy: Entity, rawAmount: number): number {
  if (!isLivingEnemy(sim, enemy)) return 0;
  const dmg = r2(Math.max(0, rawAmount));
  if (dmg <= 0) return 0;

  const E = must(enemy.get(Enemy));
  const h = must(enemy.get(Health));
  const pos = must(enemy.get(Position));

  h.hp -= dmg;
  if (h.hp <= 0 && opensCore(sim.world, enemy)) h.hp = 1;
  enemy.set(Health, h);
  const killed = h.hp <= 0;

  emit(sim, {
    type: 'hit',
    target: enemy as number,
    x: pos.x,
    z: pos.z,
    amount: dmg,
    crit: false,
    player: false,
    killed,
  });

  if (!E.awake) {
    if (combatHooks) {
      combatHooks.wakePack(sim, E.pack);
    } else {
      E.awake = true;
      E.state = 'chase';
      enemy.set(Enemy, E);
    }
  }
  if (killed) {
    if (combatHooks) {
      combatHooks.killEnemy(sim, enemy, false);
    } else {
      emit(sim, { type: 'death', entity: enemy as number, kind: E.kind, x: pos.x, z: pos.z, elite: E.elite });
      enemy.remove(Enemy, Health);
      enemy.add(Corpse({ kind: E.kind, steps: 180 }));
    }
    getWorldState(sim).enemies.delete(enemy);
  }
  return dmg;
}

function enemiesInRadiusSorted(sim: Sim, x: number, z: number, radius: number): Entity[] {
  const r2Dist = radius * radius;
  const hits: Entity[] = [];
  for (const candidate of sim.world.query(Enemy, Position, Health)) {
    if (!isLivingEnemy(sim, candidate)) continue;
    const cp = must(candidate.get(Position));
    const dx = cp.x - x;
    const dz = cp.z - z;
    if (dx * dx + dz * dz <= r2Dist) {
      hits.push(candidate);
    }
  }
  hits.sort((a, b) => (a as number) - (b as number));
  return hits;
}

function spawnVolatileSlagCloud(
  sim: SimInternal,
  sourceEnemy: Entity,
  x: number,
  z: number,
  def: ComboDetonationDef,
): Entity {
  const cloud = sim.world.spawn(
    VolatileSlagCloud({
      x,
      z,
      radius: def.aoeRadius,
      remainingSteps: def.cloudDurationSteps,
      tickTimer: def.cloudTickIntervalSteps,
      tickIntervalSteps: def.cloudTickIntervalSteps,
      damagePerTick: def.cloudDamagePerTick,
      sourceEntity: sourceEnemy as number,
    }),
    Position({ x, z }),
  );

  emitEnemyAilment(sim, {
    type: 'slagCloudSpawn',
    cloudEntity: cloud as number,
    sourceEntity: sourceEnemy as number,
    x,
    z,
    radius: def.aoeRadius,
    durationSteps: def.cloudDurationSteps,
    damagePerTick: def.cloudDamagePerTick,
  });
  return cloud;
}

function findMatchingCombo(rec: EnemyAilmentRecord, trigger: ComboTriggerKind): ComboDetonationDef | null {
  for (const comboId of COMBO_DETONATION_IDS) {
    const def = COMBO_DETONATION_DEFS[comboId];
    if (rec.comboCooldowns[comboId] > 0) continue;

    const [a, b] = def.pair;
    if (trigger === 'impact') {
      if (b === 'impact' && rec.slots[a].active) return def;
      continue;
    }

    if (a === trigger && b !== 'impact' && rec.slots[b].active) return def;
    if (b === trigger && rec.slots[a].active) return def;
  }
  return null;
}

function executeComboDetonation(
  sim: SimInternal,
  enemy: Entity,
  rec: EnemyAilmentRecord,
  def: ComboDetonationDef,
  trigger: ComboTriggerKind,
  hitDamage?: number,
): ComboDetonationResult {
  const pos = must(enemy.get(Position));
  const hostHp = must(enemy.get(Health)).hp;
  const hostId = enemy as number;
  const cx = pos.x;
  const cz = pos.z;

  const consumed: EnemyAilmentId[] = [];
  const [first, second] = def.pair;
  if (rec.slots[first].active) {
    clearSlot(rec.slots[first]);
    consumed.push(first);
  }
  if (second !== 'impact' && rec.slots[second].active) {
    clearSlot(rec.slots[second]);
    consumed.push(second);
  }

  rec.comboCooldowns[def.id] = def.cooldownSteps;

  const fullDamage = r2(def.baseDamage + hostHp * def.healthScalePct);
  const primaryDamage = r2(limitHealthCombo(enemy, fullDamage, def, 1, hitDamage));
  const targets = enemiesInRadiusSorted(sim, cx, cz, def.aoeRadius);
  const affectedEntities: number[] = [];

  if (def.id === 'corrosive_melt') {
    for (const target of targets) {
      const targetRec = getEnemyAilmentState(sim, target);
      targetRec.corrosiveMeltSteps = def.vulnerabilityDurationSteps;
      targetRec.corrosiveMeltBonus = def.vulnerabilityBonus;
    }
  }

  let cloudEntityId: number | undefined;
  if (def.id === 'volatile_slag') {
    const cloud = spawnVolatileSlagCloud(sim, enemy, cx, cz, def);
    cloudEntityId = cloud as number;
  }

  if (primaryDamage > 0 && applyElementalDamage(sim, enemy, primaryDamage) > 0) {
    affectedEntities.push(hostId);
  }

  if (def.secondaryShare > 0) {
    const splashDamage = r2(fullDamage * def.secondaryShare);
    if (splashDamage > 0) {
      for (const target of targets) {
        if (target === enemy) continue;
        if (
          applyElementalDamage(
            sim,
            target,
            limitHealthCombo(target, splashDamage, def, def.secondaryShare, hitDamage),
          ) > 0
        ) {
          affectedEntities.push(target as number);
        }
      }
    }
  }

  affectedEntities.sort((a, b) => a - b);

  const result: ComboDetonationResult = {
    combo: def.id,
    label: def.label,
    entity: hostId,
    trigger,
    consumed,
    x: cx,
    z: cz,
    radius: def.aoeRadius,
    damage: primaryDamage,
    affectedEntities,
    cooldownSteps: def.cooldownSteps,
    ...(cloudEntityId !== undefined ? { cloudEntity: cloudEntityId } : {}),
  };

  emitEnemyAilment(sim, { type: 'ailmentCombo', ...result });
  return result;
}

/**
 * Applies raw elemental buildup to an enemy entity, scaled by its resistance.
 * Activates the ailment at threshold (100) and triggers any matching elemental combo detonation
 * when an interacting ailment is already active and off cooldown.
 */
export function applyEnemyAilmentBuildup(
  sim: Sim,
  enemy: Entity,
  ailment: EnemyAilmentId,
  rawAmount: number,
  source?: string,
  opts?: ApplyEnemyAilmentOptions,
): ApplyEnemyAilmentResult {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || !isLivingEnemy(sim, enemy)) {
    return { applied: false, activated: false, buildup: 0, stacks: 0, combo: null };
  }

  const s = sim as SimInternal;
  const def = ENEMY_AILMENT_DEFS[ailment];
  const rec = getEnemyAilmentState(sim, enemy);
  const slot = rec.slots[ailment];

  if (slot.immunitySteps > 0) {
    return { applied: false, activated: false, buildup: r4(slot.buildup), stacks: slot.stacks, combo: null };
  }

  const resistPct = rec.resists[ailment];
  const resistMult = clamp(
    1 - resistPct / 100,
    ENEMY_AILMENT_RESIST_BOUNDS.minMult,
    ENEMY_AILMENT_RESIST_BOUNDS.maxMult,
  );
  const scaled = rawAmount * resistMult;
  if (scaled <= 0) {
    return { applied: false, activated: false, buildup: r4(slot.buildup), stacks: slot.stacks, combo: null };
  }

  slot.buildup += scaled;
  slot.sinceBuildupSteps = 0;

  emitEnemyAilment(sim, {
    type: 'enemyAilmentBuildup',
    entity: enemy as number,
    ailment,
    buildup: r4(slot.buildup),
    threshold: def.threshold,
    ...(source !== undefined ? { source } : {}),
  });

  if (slot.buildup < def.threshold) {
    return {
      applied: true,
      activated: false,
      buildup: r4(slot.buildup),
      stacks: slot.stacks,
      combo: null,
    };
  }

  const wasActive = slot.active;
  slot.active = true;
  slot.stacks = Math.min(def.maxStacks, slot.stacks + 1);
  slot.remainingSteps = def.durationSteps;
  if (!wasActive) slot.tickTimer = def.tickIntervalSteps;
  slot.buildup = 0;

  emitEnemyAilment(sim, {
    type: 'enemyAilmentApply',
    entity: enemy as number,
    ailment,
    stacks: slot.stacks,
    durationSteps: slot.remainingSteps,
  });

  const allowCombo = opts?.allowCombo !== false;
  const comboDef = allowCombo ? findMatchingCombo(rec, ailment) : null;
  const combo = comboDef ? executeComboDetonation(s, enemy, rec, comboDef, ailment, opts?.hitDamage) : null;

  return {
    applied: true,
    activated: true,
    buildup: 0,
    stacks: combo ? 0 : slot.stacks,
    combo,
  };
}

/**
 * Evaluates a heavy physical/impact hit against an enemy. If the enemy has active `cryo`
 * and `shatter` is off cooldown, triggers a Shatter burst scaled to enemy health.
 */
export function applyEnemyImpact(
  sim: Sim,
  enemy: Entity,
  impactPower: number,
  minImpactThreshold = SHATTER_IMPACT_THRESHOLD,
  opts?: ApplyEnemyAilmentOptions,
): ComboDetonationResult | null {
  if (opts?.allowCombo === false) return null;
  if (!Number.isFinite(impactPower) || impactPower < minImpactThreshold || !isLivingEnemy(sim, enemy)) {
    return null;
  }
  const rec = getEnemyAilmentState(sim, enemy);
  const comboDef = findMatchingCombo(rec, 'impact');
  if (!comboDef) return null;
  return executeComboDetonation(sim as SimInternal, enemy, rec, comboDef, 'impact', opts?.hitDamage);
}

function stepVolatileSlagClouds(sim: SimInternal): void {
  const clouds = [...sim.world.query(VolatileSlagCloud, Position)];
  clouds.sort((a, b) => (a as number) - (b as number));

  for (const cloudEntity of clouds) {
    if (!sim.world.has(cloudEntity)) continue;
    const cloud = must(cloudEntity.get(VolatileSlagCloud));
    cloud.remainingSteps--;
    cloud.tickTimer--;

    if (cloud.tickTimer <= 0) {
      cloud.tickTimer = cloud.tickIntervalSteps;
      const targets = enemiesInRadiusSorted(sim, cloud.x, cloud.z, cloud.radius);
      const affectedEntities: number[] = [];
      for (const target of targets) {
        if (applyElementalDamage(sim, target, cloud.damagePerTick) > 0) {
          affectedEntities.push(target as number);
        }
      }
      emitEnemyAilment(sim, {
        type: 'slagCloudTick',
        cloudEntity: cloudEntity as number,
        x: cloud.x,
        z: cloud.z,
        radius: cloud.radius,
        damage: cloud.damagePerTick,
        affectedEntities,
      });
    }

    if (cloud.remainingSteps <= 0) {
      emitEnemyAilment(sim, {
        type: 'slagCloudExpire',
        cloudEntity: cloudEntity as number,
        x: cloud.x,
        z: cloud.z,
      });
      cloudEntity.destroy();
    } else {
      cloudEntity.set(VolatileSlagCloud, cloud);
    }
  }
}

/**
 * Advances all enemy ailment buildups, decay timers, DoT ticks, combo cooldowns,
 * corrosive melt vulnerability timers, and Volatile Slag clouds by one fixed step (1/60 s).
 */
export function enemyAilmentStep(sim: Sim): void {
  const s = sim as SimInternal;
  const ws = getWorldState(sim);

  const tracked = [...ws.enemies.entries()].sort(([a], [b]) => (a as number) - (b as number));
  for (const [enemy, rec] of tracked) {
    if (!isLivingEnemy(sim, enemy)) {
      ws.enemies.delete(enemy);
      continue;
    }

    for (const comboId of COMBO_DETONATION_IDS) {
      if (rec.comboCooldowns[comboId] > 0) {
        rec.comboCooldowns[comboId]--;
      }
    }

    if (rec.corrosiveMeltSteps > 0) {
      rec.corrosiveMeltSteps--;
      if (rec.corrosiveMeltSteps === 0) rec.corrosiveMeltBonus = 0;
    }

    for (const id of ENEMY_AILMENT_IDS) {
      const def = ENEMY_AILMENT_DEFS[id];
      const slot = rec.slots[id];

      if (slot.immunitySteps > 0) {
        slot.immunitySteps--;
      }

      if (slot.buildup > 0) {
        slot.sinceBuildupSteps++;
        if (slot.sinceBuildupSteps > def.decayDelaySteps) {
          slot.buildup = Math.max(0, slot.buildup - def.decayPerStep);
          if (slot.buildup === 0) slot.sinceBuildupSteps = 0;
        }
      } else {
        slot.sinceBuildupSteps = 0;
      }

      if (!slot.active) continue;

      slot.remainingSteps = Math.max(0, slot.remainingSteps - 1);
      slot.tickTimer--;

      if (slot.tickTimer <= 0) {
        slot.tickTimer = def.tickIntervalSteps;
        const damage = def.dotPerStack * slot.stacks;
        if (damage > 0) {
          applyElementalDamage(s, enemy, damage);
          emitEnemyAilment(sim, {
            type: 'enemyAilmentTick',
            entity: enemy as number,
            ailment: id,
            stacks: slot.stacks,
            damage,
          });
          if (!isLivingEnemy(sim, enemy)) {
            ws.enemies.delete(enemy);
            break;
          }
        }
      }

      if (slot.remainingSteps <= 0) {
        slot.active = false;
        slot.stacks = 0;
        slot.remainingSteps = 0;
        slot.tickTimer = 0;
        slot.immunitySteps = def.immunitySteps;
        emitEnemyAilment(sim, {
          type: 'enemyAilmentExpire',
          entity: enemy as number,
          ailment: id,
        });
      }
    }
  }

  stepVolatileSlagClouds(s);
}

function speedMult(sim: Sim, enemy: Entity, key: 'moveSpeedMult' | 'actionSpeedMult'): number {
  const rec = getWorldState(sim).enemies.get(enemy);
  if (!rec) return 1;
  let mult = 1;
  for (const id of ENEMY_AILMENT_IDS) if (rec.slots[id].active) mult *= ENEMY_AILMENT_DEFS[id][key];
  return limitSlow(enemy, clamp(mult, 0.1, 1));
}

/** Movement speed multiplier for an enemy from active ailments (e.g. cryo = 0.5). */
export const enemyMoveSpeedMult = (sim: Sim, enemy: Entity) => speedMult(sim, enemy, 'moveSpeedMult');

/** Action/attack speed multiplier for an enemy from active ailments (e.g. cryo = 0.5). */
export const enemyActionSpeedMult = (sim: Sim, enemy: Entity) => speedMult(sim, enemy, 'actionSpeedMult');

/** Incoming hit damage multiplier on an enemy from Shock stacks and Corrosive Melt vulnerability. */
export function enemyIncomingDamageMult(sim: Sim, enemy: Entity): number {
  const rec = getWorldState(sim).enemies.get(enemy);
  if (!rec) return 1;
  let bonus = rec.corrosiveMeltSteps > 0 ? rec.corrosiveMeltBonus : 0;
  for (const id of ENEMY_AILMENT_IDS) {
    const slot = rec.slots[id];
    if (!slot.active || slot.stacks <= 0) continue;
    const def = ENEMY_AILMENT_DEFS[id];
    if (def.incomingDamageMultPerStack <= 0) continue;
    const capBonus = Math.max(0, def.incomingDamageMultCap - 1);
    bonus += Math.min(capBonus, slot.stacks * def.incomingDamageMultPerStack);
  }
  return r4(1 + limitDamageBonus(enemy, bonus));
}

/** Returns snapshots of all active Volatile Slag clouds in the simulation world. */
export function getVolatileSlagClouds(sim: Sim): VolatileSlagCloudSnapshot[] {
  const out: VolatileSlagCloudSnapshot[] = [];
  for (const cloudEntity of sim.world.query(VolatileSlagCloud)) {
    const c = must(cloudEntity.get(VolatileSlagCloud));
    out.push({
      entity: cloudEntity as number,
      x: c.x,
      z: c.z,
      radius: c.radius,
      remainingSteps: c.remainingSteps,
      tickTimer: c.tickTimer,
      damagePerTick: c.damagePerTick,
      sourceEntity: c.sourceEntity,
    });
  }
  out.sort((a, b) => a.entity - b.entity);
  return out;
}

/** Plain-JSON snapshot of an enemy's ailment gauges, combo cooldowns, and active multipliers. */
export function summarizeEnemyAilments(sim: Sim, enemy: Entity): EnemyAilmentsSnapshot {
  const rec = getWorldState(sim).enemies.get(enemy) ?? createEnemyAilmentRecord();
  return {
    ailments: {
      burn: {
        active: rec.slots.burn.active,
        buildup: r4(rec.slots.burn.buildup),
        threshold: ENEMY_AILMENT_DEFS.burn.threshold,
        stacks: rec.slots.burn.stacks,
        remainingSteps: rec.slots.burn.remainingSteps,
        immunitySteps: rec.slots.burn.immunitySteps,
      },
      poison: {
        active: rec.slots.poison.active,
        buildup: r4(rec.slots.poison.buildup),
        threshold: ENEMY_AILMENT_DEFS.poison.threshold,
        stacks: rec.slots.poison.stacks,
        remainingSteps: rec.slots.poison.remainingSteps,
        immunitySteps: rec.slots.poison.immunitySteps,
      },
      shock: {
        active: rec.slots.shock.active,
        buildup: r4(rec.slots.shock.buildup),
        threshold: ENEMY_AILMENT_DEFS.shock.threshold,
        stacks: rec.slots.shock.stacks,
        remainingSteps: rec.slots.shock.remainingSteps,
        immunitySteps: rec.slots.shock.immunitySteps,
      },
      cryo: {
        active: rec.slots.cryo.active,
        buildup: r4(rec.slots.cryo.buildup),
        threshold: ENEMY_AILMENT_DEFS.cryo.threshold,
        stacks: rec.slots.cryo.stacks,
        remainingSteps: rec.slots.cryo.remainingSteps,
        immunitySteps: rec.slots.cryo.immunitySteps,
      },
    },
    comboCooldowns: { ...rec.comboCooldowns },
    moveSpeedMult: enemyMoveSpeedMult(sim, enemy),
    actionSpeedMult: enemyActionSpeedMult(sim, enemy),
    incomingDamageMult: enemyIncomingDamageMult(sim, enemy),
    corrosiveMeltSteps: rec.corrosiveMeltSteps,
  };
}
