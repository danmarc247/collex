import { z } from 'zod';
import type { SceneId } from '../actions';
import { linear } from '../curves';
import type { Rng } from '../rng';
import {
  clampLevel,
  TIER_BASE_WEIGHT,
  TIER_BOSS_MULT,
  TIER_ELITE_MULT,
  TIER1_LEVEL_DECAY,
  TIER1_LEVEL_FLOOR,
  TIER6_PER_FRICTION,
  TIERS,
} from './tuning';
import type { Tier } from './types';

/** Campaign installment index (I through V). */
export type Installment = 1 | 2 | 3 | 4 | 5;

/** Drop source used by campaign rarity gates. */
export type DropSource = 'mob' | 'elite' | 'boss' | 'capstone' | 'rare_chest' | 'stacks';

/** Boss first-kill milestone identifiers across Installments I–V. */
export const BOSS_MILESTONE_IDS = [
  'inst1_capstone',
  'inst2_foundry',
  'inst3_gallery',
  'inst4_bleach',
  'inst5_finale',
] as const;

export type BossMilestoneId = (typeof BOSS_MILESTONE_IDS)[number];

/** Narrative designations per rarity tier, preserving TIER_NAMES for UI backward compatibility. */
export const TIER_DESIGNATIONS: Record<Tier, string> = {
  1: 'Issue',
  2: 'Field-Modified',
  3: 'Contraband',
  4: 'Auteur Prototype',
  5: 'Socketed Rig Frame',
  6: 'Unredacted Paradox',
};

/** Deterministic dry-spell pity thresholds by chase tier. */
export const PITY_THRESHOLD: Record<Tier, number> = {
  1: 1,
  2: 4,
  3: 8,
  4: 12,
  5: 18,
  6: 25,
};

/** Minimum Endless Stacks depth or Friction required for Tier 6 before Act V finale clear. */
export const STACKS_T6_MIN_DEPTH = 5;
export const STACKS_T6_MIN_FRICTION = 50;

/** Minimum level band for Installment V / Endless Stacks Tier 6 eligibility. */
export const LATE_CAMPAIGN_MIN_LEVEL = 23;

/** Signature minimum reward tier guaranteed on first kill of each installment boss milestone. */
export const BOSS_MILESTONE_TIER: Record<BossMilestoneId, Tier> = {
  inst1_capstone: 3,
  inst2_foundry: 4,
  inst3_gallery: 5,
  inst4_bleach: 5,
  inst5_finale: 6,
};

export type RarityUnlockSource =
  BossMilestoneId | 'sector1_mid' | 'rare_chest' | 'stacks_depth' | 'stacks_friction' | 'campaign_level';

export interface RarityUnlockEvent {
  type: 'rarityUnlock';
  tier: Tier;
  designation: string;
  source: RarityUnlockSource;
}

export interface PityState {
  misses: number;
  chaseTier: Tier;
}

export interface RarityPacingState {
  maxUnlockedTier: Tier;
  pity: PityState;
  bossMilestones: Record<BossMilestoneId, boolean>;
  sector1MidMilestoneCleared: boolean;
  actVFinaleCleared: boolean;
}

export interface RarityGateContext {
  level?: number;
  installment?: Installment;
  source?: DropSource;
  elite?: boolean;
  boss?: boolean;
  scene?: SceneId;
  depth?: number;
  bestDepth?: number;
  friction?: number;
  sectorsCleared?: number;
  sector1BossDefeated?: boolean;
  sector1MidMilestoneCleared?: boolean;
  actVFinaleCleared?: boolean;
  bossMilestones?: Partial<Record<BossMilestoneId, boolean>>;
  maxUnlockedTier?: Tier;
}

export interface PityRollOutcome {
  pity: PityState;
  tier: Tier;
  pityTriggered: boolean;
}

export interface BossMilestoneOutcome {
  state: RarityPacingState;
  firstKill: boolean;
  guaranteedTier: Tier | null;
  events: RarityUnlockEvent[];
}

export interface RarityUnlockOutcome {
  state: RarityPacingState;
  unlocked: boolean;
  events: RarityUnlockEvent[];
}

export interface ShopTierCapContext {
  maxUnlockedTier: Tier;
  friction?: number;
  tier6Unlocked?: boolean;
}

/* ---------- Zod Persistence Schema ---------- */

export const TierSchema: z.ZodType<Tier> = z.literal([1, 2, 3, 4, 5, 6]);

export const PityStateSchema: z.ZodType<PityState> = z.object({
  misses: z.number().int().min(0),
  chaseTier: TierSchema,
});

export const BossMilestonesSchema: z.ZodType<Record<BossMilestoneId, boolean>> = z.object({
  inst1_capstone: z.boolean(),
  inst2_foundry: z.boolean(),
  inst3_gallery: z.boolean(),
  inst4_bleach: z.boolean(),
  inst5_finale: z.boolean(),
});

export const RarityPacingSchema: z.ZodType<RarityPacingState> = z.object({
  maxUnlockedTier: TierSchema,
  pity: PityStateSchema,
  bossMilestones: BossMilestonesSchema,
  sector1MidMilestoneCleared: z.boolean(),
  actVFinaleCleared: z.boolean(),
});

export function createBossMilestones(): Record<BossMilestoneId, boolean> {
  return {
    inst1_capstone: false,
    inst2_foundry: false,
    inst3_gallery: false,
    inst4_bleach: false,
    inst5_finale: false,
  };
}

/** Initial campaign rarity state at the start of Act I: Tiers 1–2 unlocked, zero pity misses. */
export function createRarityPacingState(): RarityPacingState {
  return {
    maxUnlockedTier: 2,
    pity: { misses: 0, chaseTier: 2 },
    bossMilestones: createBossMilestones(),
    sector1MidMilestoneCleared: false,
    actVFinaleCleared: false,
  };
}

export function parseRarityPacingState(raw: unknown): RarityPacingState | null {
  const result = RarityPacingSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function serializeRarityPacingState(state: RarityPacingState): RarityPacingState {
  return RarityPacingSchema.parse(structuredClone(state));
}

/** Migrates missing or partial legacy save payloads into a valid RarityPacingState. */
export function migrateRarityPacingState(raw: unknown): RarityPacingState {
  const parsed = parseRarityPacingState(raw);
  if (parsed) return parsed;
  const defaults = createRarityPacingState();
  if (!raw || typeof raw !== 'object') return defaults;

  const record = raw as Record<string, unknown>;
  const maxUnlockedTier = TierSchema.safeParse(record.maxUnlockedTier);
  const actVFinaleCleared = typeof record.actVFinaleCleared === 'boolean' ? record.actVFinaleCleared : false;
  const sector1MidMilestoneCleared =
    typeof record.sector1MidMilestoneCleared === 'boolean' ? record.sector1MidMilestoneCleared : false;

  const milestonesRaw =
    record.bossMilestones && typeof record.bossMilestones === 'object'
      ? (record.bossMilestones as Record<string, unknown>)
      : {};
  const bossMilestones = createBossMilestones();
  for (const id of BOSS_MILESTONE_IDS) {
    bossMilestones[id] = typeof milestonesRaw[id] === 'boolean' ? milestonesRaw[id] : false;
  }

  const pityParsed = PityStateSchema.safeParse(record.pity);
  let pity: PityState = defaults.pity;
  if (pityParsed.success) {
    pity = pityParsed.data;
  } else if (
    typeof record.pityMisses === 'number' &&
    Number.isInteger(record.pityMisses) &&
    record.pityMisses >= 0
  ) {
    const fallbackChase = maxUnlockedTier.success ? maxUnlockedTier.data : defaults.maxUnlockedTier;
    pity = { misses: record.pityMisses, chaseTier: fallbackChase };
  }

  return RarityPacingSchema.parse({
    maxUnlockedTier: maxUnlockedTier.success ? maxUnlockedTier.data : defaults.maxUnlockedTier,
    pity,
    bossMilestones,
    sector1MidMilestoneCleared,
    actVFinaleCleared,
  });
}

/* ---------- Campaign Ceiling & Mask Resolution ---------- */

function clampTier(value: number): Tier {
  if (!Number.isFinite(value) || value <= 1) return 1;
  if (value >= 6) return 6;
  return Math.floor(value) as Tier;
}

function clampFriction(friction: number): number {
  if (!Number.isFinite(friction) || friction <= 0) return 0;
  return Math.min(100, friction);
}

/** Maps a character/sector level to its campaign Installment (1..5). */
export function installmentFromLevel(level: number): Installment {
  const clamped = clampLevel(level);
  if (clamped <= 6) return 1;
  if (clamped <= 12) return 2;
  if (clamped <= 16) return 3;
  if (clamped <= 22) return 4;
  return 5;
}

/**
 * Resolves the persistent campaign-wide rarity ceiling (used for standard progression,
 * shops, and baseline chase tier) without drop-source-specific overrides.
 */
export function resolveCampaignCeiling(ctx: RarityGateContext = {}): Tier {
  const level = clampLevel(ctx.level ?? 1);
  const installment = ctx.installment ?? installmentFromLevel(level);
  const friction = clampFriction(ctx.friction ?? 0);
  const sectorsCleared = Math.max(0, Math.floor(ctx.sectorsCleared ?? 0));
  const depth = Math.max(0, Math.floor(ctx.depth ?? 0));
  const bestDepth = Math.max(0, Math.floor(ctx.bestDepth ?? 0));
  const effectiveDepth = Math.max(depth, bestDepth);
  const milestones = ctx.bossMilestones;

  const sector1Cleared =
    Boolean(ctx.sector1BossDefeated) ||
    Boolean(ctx.sector1MidMilestoneCleared) ||
    Boolean(milestones?.inst1_capstone) ||
    sectorsCleared >= 1;
  const foundryCleared = Boolean(milestones?.inst2_foundry) || sectorsCleared >= 2;
  const galleryCleared =
    Boolean(milestones?.inst3_gallery) || Boolean(milestones?.inst4_bleach) || sectorsCleared >= 3;
  const finaleCleared = Boolean(ctx.actVFinaleCleared) || Boolean(milestones?.inst5_finale);
  const inStacks = ctx.scene === 'stacks' || ctx.source === 'stacks';

  let ceiling: Tier = 2;

  if (
    friction > 0 &&
    (finaleCleared ||
      (installment >= 5 &&
        inStacks &&
        (effectiveDepth >= STACKS_T6_MIN_DEPTH || friction >= STACKS_T6_MIN_FRICTION)))
  ) {
    ceiling = 6;
  } else if (installment >= 4 || galleryCleared) {
    ceiling = 5;
  } else if (installment >= 3 || foundryCleared) {
    ceiling = 4;
  } else if (installment >= 2 || sector1Cleared) {
    ceiling = 3;
  }

  if (ctx.maxUnlockedTier !== undefined) {
    const persisted = clampTier(ctx.maxUnlockedTier);
    // Persisted Tier 6 still requires active friction > 0 to roll.
    const cappedPersisted: Tier = persisted === 6 && friction <= 0 ? 5 : persisted;
    if (cappedPersisted > ceiling) ceiling = cappedPersisted;
  }

  return ceiling;
}

/**
 * Computes per-tier drop eligibility mask for a given campaign + encounter context.
 * Enforces Installment I–V gates, Sector 01 elite/boss T3, Foundry capstone/rare_chest T4,
 * Gallery boss T5, and late-campaign friction-gated T6.
 */
export function tierUnlockMask(ctx: RarityGateContext = {}): Record<Tier, boolean> {
  const level = clampLevel(ctx.level ?? 1);
  const installment = ctx.installment ?? installmentFromLevel(level);
  const friction = clampFriction(ctx.friction ?? 0);
  const depth = Math.max(0, Math.floor(ctx.depth ?? 0));
  const bestDepth = Math.max(0, Math.floor(ctx.bestDepth ?? 0));
  const effectiveDepth = Math.max(depth, bestDepth);
  const source = ctx.source;
  const isElite = Boolean(ctx.elite) || source === 'elite';
  const isBoss = Boolean(ctx.boss) || source === 'boss' || source === 'capstone';
  const isCapstone = source === 'capstone';
  const isRareChest = source === 'rare_chest';
  const inStacks = ctx.scene === 'stacks' || source === 'stacks';
  const finaleCleared = Boolean(ctx.actVFinaleCleared) || Boolean(ctx.bossMilestones?.inst5_finale);
  const campaignCeiling = resolveCampaignCeiling(ctx);

  const mask: Record<Tier, boolean> = {
    1: true,
    2: true,
    3: false,
    4: false,
    5: false,
    6: false,
  };

  if (installment === 1) {
    mask[3] = isElite || isBoss || campaignCeiling >= 3;
    return mask;
  }

  if (installment === 2) {
    mask[3] = true;
    mask[4] = isCapstone || isRareChest || campaignCeiling >= 4;
    return mask;
  }

  if (installment === 3) {
    mask[3] = true;
    mask[4] = true;
    mask[5] = isBoss || campaignCeiling >= 5;
    return mask;
  }

  if (installment === 4) {
    mask[3] = true;
    mask[4] = true;
    mask[5] = true;
    return mask;
  }

  // Installment V & Endless Stacks (Levels 23+)
  mask[3] = true;
  mask[4] = true;
  mask[5] = true;
  mask[6] =
    friction > 0 &&
    level >= LATE_CAMPAIGN_MIN_LEVEL &&
    (finaleCleared ||
      (inStacks && (effectiveDepth >= STACKS_T6_MIN_DEPTH || friction >= STACKS_T6_MIN_FRICTION)));

  return mask;
}

/** Resolves the highest tier allowed for a drop context. */
export function resolveDropCeiling(ctx: RarityGateContext = {}): Tier {
  const mask = tierUnlockMask(ctx);
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const t = TIERS[i];
    if (t !== undefined && mask[t]) return t;
  }
  return 1;
}

/** Resolves the current campaign chase tier for bad-luck pity tracking. */
export function resolveChaseTier(ctx: RarityGateContext = {}): Tier {
  const ceiling = resolveDropCeiling(ctx);
  const campaignCeiling = resolveCampaignCeiling(ctx);
  return Math.max(2, Math.min(ceiling, Math.max(ceiling, campaignCeiling))) as Tier;
}

/* ---------- Weight Filtering & Gated Tier Rolling ---------- */

/**
 * Filters a tier weight table by `ceiling` and `friction`.
 * Tiers above `ceiling` are zeroed; Tier 6 is always zeroed when `friction <= 0`.
 */
export function applyRarityCeiling(
  baseWeights: Readonly<Record<Tier, number>>,
  ceiling: Tier,
  friction: number,
): Record<Tier, number> {
  const clampedFriction = clampFriction(friction);
  const rawCeiling = clampTier(ceiling);
  const effectiveCeiling: Tier = rawCeiling >= 6 && clampedFriction <= 0 ? 5 : rawCeiling;

  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<Tier, number>;
  for (const t of TIERS) {
    if (t > effectiveCeiling) {
      out[t] = 0;
      continue;
    }
    if (t === 6 && clampedFriction <= 0) {
      out[t] = 0;
      continue;
    }
    const raw = baseWeights[t];
    out[t] = Number.isFinite(raw) && raw > 0 ? raw : 0;
  }
  return out;
}

/** Computes campaign-gated tier weights from base tuning curves and `tierUnlockMask`. */
export function gatedTierWeights(ctx: RarityGateContext = {}): Record<Tier, number> {
  const level = clampLevel(ctx.level ?? 1);
  const friction = clampFriction(ctx.friction ?? 0);
  const isElite = Boolean(ctx.elite) || ctx.source === 'elite';
  const isBoss = Boolean(ctx.boss) || ctx.source === 'boss' || ctx.source === 'capstone';
  const mask = tierUnlockMask(ctx);

  const raw = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<Tier, number>;
  for (const t of TIERS) {
    if (!mask[t]) {
      raw[t] = 0;
      continue;
    }
    let w = TIER_BASE_WEIGHT[t];
    if (t === 1) w *= linear(1, -TIER1_LEVEL_DECAY, level - 1, TIER1_LEVEL_FLOOR);
    if (t === 6) w = linear(0, TIER6_PER_FRICTION, friction);
    if (isElite) w *= TIER_ELITE_MULT[t];
    if (isBoss) w *= TIER_BOSS_MULT[t];
    raw[t] = w;
  }

  return applyRarityCeiling(raw, resolveDropCeiling(ctx), friction);
}

/** Deterministic weighted tier roll under campaign gating. */
export function rollGatedTier(rng: Rng, ctx: RarityGateContext = {}): Tier {
  const weights = gatedTierWeights(ctx);
  const candidates = TIERS.filter((t) => weights[t] > 0);
  if (candidates.length === 0) return resolveDropCeiling(ctx);
  return rng.weighted(candidates, (t) => weights[t]);
}

/* ---------- Deterministic Bad-Luck Pity Accumulator ---------- */

/**
 * Updates the deterministic dry-spell pity counter after an eligible item roll.
 * Increments `misses` when `rolledTier < chaseTier`; when `misses + 1 >= PITY_THRESHOLD[chaseTier]`,
 * upgrades the drop to `chaseTier` and resets `misses` to `0`. Natural hits reset `misses` to `0`.
 */
export function recordDropForPity(
  pity: Readonly<PityState>,
  rolledTier: Tier,
  chaseTier: Tier,
  eligible = true,
): PityRollOutcome {
  const targetChase = clampTier(chaseTier);
  const clampedRoll = clampTier(rolledTier);

  if (!eligible) {
    return {
      pity: { misses: Math.max(0, Math.floor(pity.misses)), chaseTier: pity.chaseTier },
      tier: clampedRoll,
      pityTriggered: false,
    };
  }

  const baseMisses = pity.chaseTier === targetChase ? Math.max(0, Math.floor(pity.misses)) : 0;

  if (clampedRoll >= targetChase) {
    return {
      pity: { misses: 0, chaseTier: targetChase },
      tier: clampedRoll,
      pityTriggered: false,
    };
  }

  const threshold = Math.max(1, PITY_THRESHOLD[targetChase]);
  const nextMisses = baseMisses + 1;
  if (nextMisses >= threshold) {
    return {
      pity: { misses: 0, chaseTier: targetChase },
      tier: targetChase,
      pityTriggered: true,
    };
  }

  return {
    pity: { misses: nextMisses, chaseTier: targetChase },
    tier: clampedRoll,
    pityTriggered: false,
  };
}

/* ---------- Vendor & Gamble Tier Capping ---------- */

function resolveEffectiveShopCap(ceilingOrCtx: Tier | ShopTierCapContext, friction = 0): Tier {
  if (typeof ceilingOrCtx === 'number') {
    const capped = clampTier(ceilingOrCtx);
    return capped >= 6 && clampFriction(friction) <= 0 ? 5 : capped;
  }
  const capped = clampTier(ceilingOrCtx.maxUnlockedTier);
  const clampedFriction = clampFriction(ceilingOrCtx.friction ?? friction);
  const t6Allowed = (ceilingOrCtx.tier6Unlocked ?? capped >= 6) && clampedFriction > 0;
  return capped >= 6 && !t6Allowed ? 5 : capped;
}

/** Caps any shop restock or vending gamble tier to the player's highest unlocked campaign tier. */
export function capShopTier(
  requestedTier: Tier,
  ceilingOrCtx: Tier | ShopTierCapContext,
  friction = 0,
): Tier {
  const effectiveCap = resolveEffectiveShopCap(ceilingOrCtx, friction);
  const clampedRequested = clampTier(requestedTier);
  return Math.min(clampedRequested, effectiveCap) as Tier;
}

/** Filters a vendor/gamble weight table so locked tiers above `maxUnlockedTier` have zero weight. */
export function capShopTierWeights(
  weights: Readonly<Partial<Record<Tier, number>>>,
  ceilingOrCtx: Tier | ShopTierCapContext,
  friction = 0,
): Record<Tier, number> {
  const effectiveCap = resolveEffectiveShopCap(ceilingOrCtx, friction);
  const normalized = {
    1: weights[1] ?? 0,
    2: weights[2] ?? 0,
    3: weights[3] ?? 0,
    4: weights[4] ?? 0,
    5: weights[5] ?? 0,
    6: weights[6] ?? 0,
  } satisfies Record<Tier, number>;

  return applyRarityCeiling(
    normalized,
    effectiveCap,
    typeof ceilingOrCtx === 'number' ? friction : (ceilingOrCtx.friction ?? friction),
  );
}

/* ---------- First-Time Unlock Events & Boss Milestones ---------- */

/** Unlocks a higher rarity tier if not yet reached, emitting `rarityUnlock` on first discovery only. */
export function unlockRarityTier(
  state: Readonly<RarityPacingState>,
  targetTier: Tier,
  source: RarityUnlockSource,
): RarityUnlockOutcome {
  const clampedTarget = clampTier(targetTier);
  if (clampedTarget <= state.maxUnlockedTier) {
    return {
      state: {
        ...state,
        pity: { ...state.pity },
        bossMilestones: { ...state.bossMilestones },
      },
      unlocked: false,
      events: [],
    };
  }

  const nextState: RarityPacingState = {
    ...state,
    maxUnlockedTier: clampedTarget,
    pity: { ...state.pity },
    bossMilestones: { ...state.bossMilestones },
  };
  const event: RarityUnlockEvent = {
    type: 'rarityUnlock',
    tier: clampedTarget,
    designation: TIER_DESIGNATIONS[clampedTarget],
    source,
  };
  return {
    state: nextState,
    unlocked: true,
    events: [event],
  };
}

/** Records a boss kill against first-kill milestones, guaranteeing its signature tier on first defeat. */
export function recordBossMilestoneKill(
  state: Readonly<RarityPacingState>,
  milestoneId: BossMilestoneId,
  friction = 0,
): BossMilestoneOutcome {
  if (state.bossMilestones[milestoneId]) {
    return {
      state: {
        ...state,
        pity: { ...state.pity },
        bossMilestones: { ...state.bossMilestones },
      },
      firstKill: false,
      guaranteedTier: null,
      events: [],
    };
  }

  const signature = BOSS_MILESTONE_TIER[milestoneId];
  const guaranteedTier: Tier = milestoneId === 'inst5_finale' && clampFriction(friction) <= 0 ? 5 : signature;

  const updatedMilestones: Record<BossMilestoneId, boolean> = {
    ...state.bossMilestones,
    [milestoneId]: true,
  };

  const baseState: RarityPacingState = {
    ...state,
    bossMilestones: updatedMilestones,
    actVFinaleCleared: state.actVFinaleCleared || milestoneId === 'inst5_finale',
    pity: { ...state.pity },
  };

  const unlockResult = unlockRarityTier(baseState, guaranteedTier, milestoneId);
  return {
    state: unlockResult.state,
    firstKill: true,
    guaranteedTier,
    events: unlockResult.events,
  };
}

/** Marks the mid-Act I milestone cleared, unlocking Tier 3 (Contraband) if still at Tier 2. */
export function recordSector1MidMilestone(state: Readonly<RarityPacingState>): RarityUnlockOutcome {
  if (state.sector1MidMilestoneCleared) {
    return unlockRarityTier(state, state.maxUnlockedTier, 'sector1_mid');
  }
  const baseState: RarityPacingState = {
    ...state,
    sector1MidMilestoneCleared: true,
    pity: { ...state.pity },
    bossMilestones: { ...state.bossMilestones },
  };
  return unlockRarityTier(baseState, 3, 'sector1_mid');
}

/** Synchronizes persistent rarity pacing state with campaign progression, emitting first-time unlock events. */
export function syncCampaignProgress(
  state: Readonly<RarityPacingState>,
  ctx: RarityGateContext = {},
): RarityUnlockOutcome {
  const ceiling = resolveCampaignCeiling({
    ...ctx,
    bossMilestones: { ...state.bossMilestones, ...ctx.bossMilestones },
    sector1MidMilestoneCleared: state.sector1MidMilestoneCleared || ctx.sector1MidMilestoneCleared,
    actVFinaleCleared: state.actVFinaleCleared || ctx.actVFinaleCleared,
    maxUnlockedTier: state.maxUnlockedTier,
  });

  if (ceiling <= state.maxUnlockedTier) {
    return unlockRarityTier(state, state.maxUnlockedTier, 'campaign_level');
  }

  let source: RarityUnlockSource = 'campaign_level';
  if (ceiling === 6) {
    if (state.actVFinaleCleared || ctx.actVFinaleCleared) source = 'inst5_finale';
    else if ((ctx.depth ?? ctx.bestDepth ?? 0) >= STACKS_T6_MIN_DEPTH) source = 'stacks_depth';
    else source = 'stacks_friction';
  }

  return unlockRarityTier(state, ceiling, source);
}
