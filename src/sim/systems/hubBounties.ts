/**
 * Pure headless Sector 01 Dispatch & Bounty Board simulation (`src/sim/systems/hubBounties.ts`).
 *
 * Zero Three.js, zero DOM, zero unseeded randomness, zero wall-clock reads.
 * Provides:
 *  - Deterministic shift bounty generation seeded by `(seed, runCount)`
 *  - Bounty progress tracking, completion, and claimable scrip + Tier-appropriate gear payouts
 *  - Zod persistence schema (`HubBountiesSchema`)
 *  - Sector 01 Threat Dossier builder (active Rare enemy affixes, Capstone Boss threat summary,
 *    current Progressive Rarity Tier unlock ceiling & next milestone)
 *  - Direct Sector 01 Wing checkpoint deployment validation (`1..5`)
 */

import { z } from 'zod';
import { TILESET_ECOLOGIES } from '../enemies/ecology';
import {
  addItem,
  generateItem,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  TIER_NAMES,
  type Tier,
} from '../items';
import { createRng, deriveSeed } from '../rng';

export const SHIFT_BOUNTY_COUNT = 3;
export const SECTOR1_WING_COUNT = 5;

export const SECTOR1_WING_INDICES = [1, 2, 3, 4, 5] as const;
export type Sector1WingIndex = (typeof SECTOR1_WING_INDICES)[number];

export interface Sector1WingSpec {
  readonly wing: Sector1WingIndex;
  readonly id: string;
  readonly name: string;
  readonly threatLabel: string;
  readonly recommendedLevel: number;
}

export const SECTOR1_WINGS: readonly Sector1WingSpec[] = [
  {
    wing: 1,
    id: 'wing_1_entry_airlock',
    name: 'Entry Airlock',
    threatLabel: 'Baseline Patrols',
    recommendedLevel: 1,
  },
  {
    wing: 2,
    id: 'wing_2_drainage_spine',
    name: 'Drainage Spine',
    threatLabel: 'Acid Runoff & Swarm Packs',
    recommendedLevel: 2,
  },
  {
    wing: 3,
    id: 'wing_3_industrial_junction',
    name: 'Industrial Junction',
    threatLabel: 'Mixed Squads & Heavy Cover',
    recommendedLevel: 3,
  },
  {
    wing: 4,
    id: 'wing_4_sump_chambers',
    name: 'Sump Chambers',
    threatLabel: 'High-Density Rare Champions',
    recommendedLevel: 4,
  },
  {
    wing: 5,
    id: 'wing_5_boss_vault',
    name: 'Boss Vault',
    threatLabel: 'Capstone Containment Arena',
    recommendedLevel: 5,
  },
] as const;

export const BOUNTY_OBJECTIVE_KINDS = [
  'kill_enemies',
  'kill_rares',
  'clear_wings',
  'break_crates',
  'defeat_boss',
  'extract_scrip',
] as const;
export type BountyObjectiveKind = (typeof BOUNTY_OBJECTIVE_KINDS)[number];

export const BOUNTY_STATUSES = ['active', 'completed', 'claimed'] as const;
export type BountyStatus = (typeof BOUNTY_STATUSES)[number];

export interface ShiftBounty {
  readonly id: string;
  readonly kind: BountyObjectiveKind;
  readonly title: string;
  readonly description: string;
  readonly target: number;
  readonly progress: number;
  readonly status: BountyStatus;
  readonly rewardScrip: number;
  readonly rewardTier: Tier;
  readonly rewardSlot: ItemSlot;
  readonly rewardLevel: number;
}

export interface HubBountiesState {
  readonly seed: number;
  readonly runCount: number;
  readonly bounties: readonly ShiftBounty[];
  readonly highestUnlockedWing: Sector1WingIndex;
  readonly selectedDeployWing: Sector1WingIndex;
}

export const SECTOR1_RARE_AFFIX_IDS = [
  'thermal_slag',
  'arc_charged',
  'corrosive_leak',
  'armored_carapace',
  'pack_commander',
] as const;
export type Sector1RareAffixId = (typeof SECTOR1_RARE_AFFIX_IDS)[number];

export interface RareAffixIntel {
  readonly id: Sector1RareAffixId;
  readonly name: string;
  readonly threatTag: string;
  readonly summary: string;
  readonly countermeasure: string;
  readonly hpMultiplier: number;
  readonly damageMultiplier: number;
  readonly radiusMultiplier: number;
}

export const SECTOR1_RARE_AFFIXES: readonly RareAffixIntel[] = [
  {
    id: 'thermal_slag',
    name: 'Thermal Slag',
    threatTag: 'BURN // AREA HAZARD',
    summary: 'Leaves superheated slag pools every 60 ticks and applies thermal burn on proximity or hit.',
    countermeasure: 'Kite out of glowing slag trails and clear burn stacks before closing distance.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'arc_charged',
    name: 'Arc-Charged',
    threatTag: 'SHOCK // CHAIN BOLT',
    summary: 'Discharges periodic chain lightning bolts against up to 3 nearby targets, inflicting Shock.',
    countermeasure: 'Maintain spacing from pack mates during discharge windows and burst between cycles.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'corrosive_leak',
    name: 'Corrosive Leak',
    threatTag: 'ACID // ARMOR SHRED',
    summary: 'Ruptures acid pools upon taking 50+ damage, reducing player armor by 30% inside the spill.',
    countermeasure: 'Reposition immediately after heavy strikes to avoid fighting inside corrosive puddles.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'armored_carapace',
    name: 'Armored Carapace',
    threatTag: 'DEFLECT // FRONTAL',
    summary: 'Reduces frontal projectile damage by 75% and deflects straight-on ballistic rounds.',
    countermeasure: 'Flank behind the forward arc via dodge-roll or deploy wide melee sweeps.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'pack_commander',
    name: 'Pack Commander',
    threatTag: 'AURA // SQUAD RALLY',
    summary: 'Grants nearby minions within 8m +25% attack speed and +30% movement speed.',
    countermeasure: 'Focus down the Pack Commander first or isolate escorts outside the 8m command aura.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
] as const;

const RARE_AFFIX_BY_ID: Readonly<Record<Sector1RareAffixId, RareAffixIntel>> = {
  thermal_slag: SECTOR1_RARE_AFFIXES[0] as RareAffixIntel,
  arc_charged: SECTOR1_RARE_AFFIXES[1] as RareAffixIntel,
  corrosive_leak: SECTOR1_RARE_AFFIXES[2] as RareAffixIntel,
  armored_carapace: SECTOR1_RARE_AFFIXES[3] as RareAffixIntel,
  pack_commander: SECTOR1_RARE_AFFIXES[4] as RareAffixIntel,
};

export interface BossPhaseWarning {
  readonly phase: 1 | 2 | 3;
  readonly hpRange: string;
  readonly title: string;
  readonly warning: string;
}

export interface CapstoneBossSummary {
  readonly bossId: 'vulc9_slag_construct';
  readonly archetype: 'ochre_sovereign';
  readonly title: string;
  readonly subtitle: string;
  readonly silhouetteId: 'vulc9_slag_construct';
  readonly arenaWing: Sector1WingIndex;
  readonly arenaName: string;
  readonly baseHp: number;
  readonly introWindupSteps: number;
  readonly staggerWindowSteps: number;
  readonly staggerDamageMultiplier: number;
  readonly guaranteedRewardTier: Tier;
  readonly phaseWarnings: readonly BossPhaseWarning[];
  readonly tacticalNote: string;
}

export const SECTOR1_CAPSTONE_BOSS: CapstoneBossSummary = {
  bossId: 'vulc9_slag_construct',
  archetype: 'ochre_sovereign',
  title: 'VULC-9 SLAG CONSTRUCT',
  subtitle: 'SECTOR 01 CAPSTONE // OCHRE SOVEREIGN CLASS',
  silhouetteId: 'vulc9_slag_construct',
  arenaWing: 5,
  arenaName: 'Boss Vault',
  baseHp: 1000,
  introWindupSteps: 120,
  staggerWindowSteps: 180,
  staggerDamageMultiplier: 1.5,
  guaranteedRewardTier: 3,
  phaseWarnings: [
    {
      phase: 1,
      hpRange: '100% - 65% HP',
      title: 'Slag Slam Choreography',
      warning: '60-step heavy slam telegraphs. Parry or dodge through impact to build stagger gauge.',
    },
    {
      phase: 2,
      hpRange: '65% - 30% HP',
      title: 'Thermal Floor Zones & Arc Barrages',
      warning: 'Ignites arena slag zones and sweeps arc volleys across mid-range lanes.',
    },
    {
      phase: 3,
      hpRange: '< 30% HP',
      title: 'Enraged Overdrive & Add Wave',
      warning: 'Attack cadence accelerates by 30% and 3 slag add units deploy into the vault.',
    },
  ],
  tacticalNote:
    'Fill the stagger gauge by parrying or dodging heavy slams to trigger a 180-step 1.5x vulnerability phase.',
} as const;

export interface ProgressiveRarityInput {
  readonly level?: number;
  readonly sectorsCleared?: number;
  readonly bestDepth?: number;
  readonly friction?: number;
  readonly sector1BossDefeated?: boolean;
  readonly actVFinaleCleared?: boolean;
}

export interface ProgressiveRarityStatus {
  readonly unlockCeiling: Tier;
  readonly ceilingName: string;
  readonly eliteCeiling: Tier;
  readonly nextUnlockTier: Tier | null;
  readonly nextUnlockTierName: string | null;
  readonly nextMilestone: string;
}

export interface Sector1DeploymentOption {
  readonly wing: Sector1WingIndex;
  readonly id: string;
  readonly name: string;
  readonly threatLabel: string;
  readonly recommendedLevel: number;
  readonly unlocked: boolean;
  readonly isLatestCheckpoint: boolean;
  readonly selected: boolean;
}

export interface WingDeploymentValidation {
  readonly ok: boolean;
  readonly requestedWing: number;
  readonly resolvedWing: Sector1WingIndex;
  readonly wingSpec: Sector1WingSpec;
  readonly reason: 'ok' | 'invalid_wing' | 'checkpoint_locked';
}

export interface ThreatDossierInput extends ProgressiveRarityInput {
  readonly activeAffixIds?: readonly Sector1RareAffixId[];
  readonly activeAffixCount?: number;
}

export interface Sector1ThreatDossier {
  readonly sectorId: 'corroded_noir';
  readonly sectorLabel: string;
  readonly seed: number;
  readonly runCount: number;
  readonly activeRareAffixes: readonly RareAffixIntel[];
  readonly allRareAffixes: readonly RareAffixIntel[];
  readonly capstoneBoss: CapstoneBossSummary & { readonly defeated: boolean };
  readonly rarityStatus: ProgressiveRarityStatus;
  readonly deployment: {
    readonly highestUnlockedWing: Sector1WingIndex;
    readonly selectedDeployWing: Sector1WingIndex;
    readonly options: readonly Sector1DeploymentOption[];
  };
}

/* ---------- Zod persistence schemas ---------- */

const TierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const Sector1WingIndexSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const BountyObjectiveKindSchema = z.enum(BOUNTY_OBJECTIVE_KINDS);
export const BountyStatusSchema = z.enum(BOUNTY_STATUSES);

export const ShiftBountySchema: z.ZodType<ShiftBounty> = z
  .object({
    id: z.string().min(1),
    kind: BountyObjectiveKindSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    target: z.number().int().positive(),
    progress: z.number().int().min(0),
    status: BountyStatusSchema,
    rewardScrip: z.number().int().positive(),
    rewardTier: TierSchema,
    rewardSlot: z.enum(ITEM_SLOTS),
    rewardLevel: z.number().int().min(1).max(99),
  })
  .refine((b) => b.progress <= b.target, {
    message: 'bounty progress cannot exceed target',
  })
  .refine((b) => (b.status === 'active' ? b.progress < b.target : b.progress === b.target), {
    message: 'completed/claimed bounties must have full progress and active bounties must be incomplete',
  });

export const HubBountiesSchema: z.ZodType<HubBountiesState> = z
  .object({
    seed: z.number().int(),
    runCount: z.number().int().min(0),
    bounties: z.array(ShiftBountySchema).max(SHIFT_BOUNTY_COUNT),
    highestUnlockedWing: Sector1WingIndexSchema,
    selectedDeployWing: Sector1WingIndexSchema,
  })
  .refine((s) => new Set(s.bounties.map((b) => b.id)).size === s.bounties.length, {
    message: 'bounty ids must be unique',
  })
  .refine((s) => s.selectedDeployWing <= s.highestUnlockedWing, {
    message: 'selected deployment wing cannot exceed highest unlocked checkpoint',
  });

export function parseHubBountiesState(raw: unknown): HubBountiesState | null {
  const result = HubBountiesSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function serializeHubBountiesState(state: HubBountiesState): HubBountiesState {
  return HubBountiesSchema.parse(structuredClone(state));
}

/* ---------- Progressive Rarity Status ---------- */

function clampTier(t: number): Tier {
  if (t <= 1) return 1;
  if (t >= 6) return 6;
  return Math.floor(t) as Tier;
}

/**
 * Resolves the campaign Progressive Rarity Tier unlock ceiling and next milestone.
 * Mirrors `openspec/changes/progressive-rarity-unlock-pacing/specs/progressive-rarity-pacing/spec.md`.
 */
export function resolveProgressiveRarityStatus(input: ProgressiveRarityInput = {}): ProgressiveRarityStatus {
  const level = Math.max(1, Math.floor(input.level ?? 1));
  const sectorsCleared = Math.max(0, Math.floor(input.sectorsCleared ?? 0));
  const bestDepth = Math.max(0, Math.floor(input.bestDepth ?? 0));
  const friction = Math.max(0, input.friction ?? 0);
  const sector1Defeated = Boolean(input.sector1BossDefeated) || sectorsCleared >= 1;
  const actVFinaleCleared = Boolean(input.actVFinaleCleared);

  let unlockCeiling: Tier = 2;
  let eliteCeiling: Tier = 3;

  if (friction > 0 && (actVFinaleCleared || (level >= 23 && (bestDepth >= 5 || friction >= 50)))) {
    unlockCeiling = 6;
    eliteCeiling = 6;
  } else if (level >= 17 || sectorsCleared >= 3) {
    unlockCeiling = 5;
    eliteCeiling = 5;
  } else if (level >= 13 || sectorsCleared >= 2) {
    unlockCeiling = 4;
    eliteCeiling = 5;
  } else if (sector1Defeated || level >= 7) {
    unlockCeiling = 3;
    eliteCeiling = 4;
  }

  let nextUnlockTier: Tier | null = null;
  let nextMilestone = 'Maximum progressive rarity ceiling reached (Tier 6 Artifact).';

  if (unlockCeiling < 3) {
    nextUnlockTier = 3;
    nextMilestone = 'Reach Level 7 to unlock Tier 3 Rare standard drops and Outpost-04 stock.';
  } else if (unlockCeiling < 4) {
    nextUnlockTier = 4;
    nextMilestone =
      'Defeat the Sector II Foundry Capstone Boss (or reach Level 13) to unlock Tier 4 Epic gear.';
  } else if (unlockCeiling < 5) {
    nextUnlockTier = 5;
    nextMilestone =
      'Defeat the Sector III Gallery Capstone Boss (or reach Level 17) to unlock Tier 5 Legendary Rig Frames.';
  } else if (unlockCeiling < 6) {
    nextUnlockTier = 6;
    nextMilestone = 'Clear the Sector V Finale to unlock Tier 6 Artifact paradox gear.';
  }

  return {
    unlockCeiling,
    ceilingName: TIER_NAMES[unlockCeiling],
    eliteCeiling,
    nextUnlockTier,
    nextUnlockTierName: nextUnlockTier ? TIER_NAMES[nextUnlockTier] : null,
    nextMilestone,
  };
}

/* ---------- Bounty Generation ---------- */

interface BountyTemplate {
  readonly kind: BountyObjectiveKind;
  readonly titles: readonly string[];
  readonly describe: (target: number) => string;
  readonly targetRange: readonly [number, number];
  readonly baseScrip: number;
  readonly scripPerUnit: number;
  readonly highTierBias: boolean;
}

/** The bosses of the three Sector I Zones, by the names they carry in the game. */
export const SECTOR1_ZONE_BOSS_NAMES: readonly string[] = [
  'corroded_noir',
  'subdeck_media',
  'cyanotype_vault',
].flatMap((id) => TILESET_ECOLOGIES[id]?.boss.name ?? []);

const BOUNTY_TEMPLATES: readonly BountyTemplate[] = [
  {
    kind: 'kill_enemies',
    titles: ['Perimeter Sweep // Hostile Purge', 'Corroded Noir // Chassis Clearance'],
    describe: (target) => `Neutralize ${target} hostile units across Sector 01 wings.`,
    targetRange: [16, 28],
    baseScrip: 35,
    scripPerUnit: 2,
    highTierBias: false,
  },
  {
    kind: 'kill_rares',
    titles: ['Priority Threat // Affixed Targets', 'Elite Telemetry // Rare Neutralization'],
    describe: (target) => `Eliminate ${target} Rare affixed champions in Sector 01.`,
    targetRange: [2, 4],
    baseScrip: 55,
    scripPerUnit: 20,
    highTierBias: true,
  },
  {
    kind: 'clear_wings',
    titles: ['Conduit Traversal // Wing Clear', 'Sector 01 // Multi-Wing Breach'],
    describe: (target) => `Clear ${target} Sector 01 wings from Entry Airlock inward.`,
    targetRange: [2, 4],
    baseScrip: 45,
    scripPerUnit: 18,
    highTierBias: false,
  },
  {
    kind: 'break_crates',
    titles: ['Supply Recovery // Crate Salvage', 'Junction Reclaim // Ordnance Crates'],
    describe: (target) => `Breach ${target} supply crates in Sector 01 corridors.`,
    targetRange: [6, 12],
    baseScrip: 30,
    scripPerUnit: 4,
    highTierBias: false,
  },
  {
    kind: 'defeat_boss',
    titles: ['Termination Order // Zone Boss', 'Capstone Order // Zone Boss'],
    describe: () => `Defeat a Zone boss of Sector 01: ${SECTOR1_ZONE_BOSS_NAMES.join(', ')}.`,
    targetRange: [1, 1],
    baseScrip: 110,
    scripPerUnit: 0,
    highTierBias: true,
  },
  {
    kind: 'extract_scrip',
    titles: ['Salvage Quota // Scrip Haul', 'Outpost Ledger // Scrip Recovery'],
    describe: (target) => `Recover ${target} Scrip from Sector 01 hostiles and containers.`,
    targetRange: [80, 140],
    baseScrip: 40,
    scripPerUnit: 0.4,
    highTierBias: false,
  },
] as const;

export interface GenerateShiftBountiesOptions {
  readonly level?: number;
  readonly sectorsCleared?: number;
  readonly maxUnlockedTier?: Tier;
}

/**
 * Generates exactly `SHIFT_BOUNTY_COUNT` (3) deterministic shift bounties seeded by `(seed, runCount)`.
 */
export function generateShiftBounties(
  seed: number,
  runCount: number,
  opts: GenerateShiftBountiesOptions = {},
): ShiftBounty[] {
  const safeSeed = seed | 0;
  const safeRunCount = Math.max(0, Math.floor(runCount));
  const level = Math.max(1, Math.min(99, Math.floor(opts.level ?? 1)));
  const maxUnlockedTier =
    opts.maxUnlockedTier ??
    resolveProgressiveRarityStatus({ level, sectorsCleared: opts.sectorsCleared }).unlockCeiling;

  const rng = createRng(deriveSeed(safeSeed, `hub-bounties:${safeRunCount}`));
  const pool = [...BOUNTY_TEMPLATES];
  rng.shuffle(pool);
  const picked = pool.slice(0, SHIFT_BOUNTY_COUNT);

  return picked.map((tpl, index) => {
    const rawTarget = rng.int(tpl.targetRange[0], tpl.targetRange[1]);
    const target = tpl.kind === 'extract_scrip' ? Math.round(rawTarget / 10) * 10 : rawTarget;
    const title = rng.pick(tpl.titles);
    const rewardSlot = rng.pick(ITEM_SLOTS);
    const rewardTier: Tier = tpl.highTierBias
      ? clampTier(maxUnlockedTier)
      : clampTier(rng.chance(0.65) ? maxUnlockedTier : Math.max(1, maxUnlockedTier - 1));
    const levelScaleBonus = Math.round((level - 1) * 6);
    const rewardScrip = Math.max(
      10,
      Math.round(tpl.baseScrip + target * tpl.scripPerUnit + levelScaleBonus + rng.int(0, 12)),
    );

    return {
      id: `shift-${safeRunCount}-b${index + 1}-${tpl.kind}`,
      kind: tpl.kind,
      title,
      description: tpl.describe(target),
      target,
      progress: 0,
      status: 'active',
      rewardScrip,
      rewardTier,
      rewardSlot,
      rewardLevel: level,
    };
  });
}

export interface CreateHubBountiesOptions extends GenerateShiftBountiesOptions {
  readonly highestUnlockedWing?: Sector1WingIndex;
  readonly selectedDeployWing?: Sector1WingIndex;
}

export function createHubBountiesState(
  seed: number,
  runCount = 0,
  opts: CreateHubBountiesOptions = {},
): HubBountiesState {
  const safeSeed = seed | 0;
  const safeRunCount = Math.max(0, Math.floor(runCount));
  const highestUnlockedWing = opts.highestUnlockedWing ?? 1;
  const rawDeploy = opts.selectedDeployWing ?? 1;
  const selectedDeployWing = (rawDeploy <= highestUnlockedWing ? rawDeploy : 1) as Sector1WingIndex;

  return {
    seed: safeSeed,
    runCount: safeRunCount,
    bounties: generateShiftBounties(safeSeed, safeRunCount, opts),
    highestUnlockedWing,
    selectedDeployWing,
  };
}

export function refreshShiftBounties(
  state: HubBountiesState,
  nextRunCount: number,
  opts: GenerateShiftBountiesOptions = {},
): HubBountiesState {
  const safeRunCount = Math.max(0, Math.floor(nextRunCount));
  return {
    ...state,
    runCount: safeRunCount,
    bounties: generateShiftBounties(state.seed, safeRunCount, opts),
  };
}

export interface BountyProgressResult {
  readonly state: HubBountiesState;
  readonly newlyCompletedIds: readonly string[];
}

/**
 * Advances progress on all active bounties matching `kind`.
 * Transitions bounties whose progress reaches `target` to `'completed'`.
 */
export function recordBountyProgress(
  state: HubBountiesState,
  kind: BountyObjectiveKind,
  amount = 1,
): BountyProgressResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { state, newlyCompletedIds: [] };
  }
  const delta = Math.floor(amount);
  if (delta <= 0) {
    return { state, newlyCompletedIds: [] };
  }

  let changed = false;
  const newlyCompletedIds: string[] = [];

  const nextBounties = state.bounties.map((bounty) => {
    if (bounty.kind !== kind || bounty.status !== 'active') {
      return bounty;
    }
    const nextProgress = Math.min(bounty.target, bounty.progress + delta);
    if (nextProgress === bounty.progress) {
      return bounty;
    }
    changed = true;
    const completed = nextProgress >= bounty.target;
    if (completed) {
      newlyCompletedIds.push(bounty.id);
    }
    return {
      ...bounty,
      progress: nextProgress,
      status: completed ? ('completed' as const) : ('active' as const),
    };
  });

  if (!changed) {
    return { state, newlyCompletedIds: [] };
  }

  return {
    state: { ...state, bounties: nextBounties },
    newlyCompletedIds,
  };
}

export interface ClaimBountyResult {
  readonly ok: boolean;
  readonly reason: 'claimed' | 'not_found' | 'not_completed' | 'already_claimed';
  readonly state: HubBountiesState;
  readonly scripAwarded: number;
  readonly item: Item | null;
  readonly itemAddedToBag: boolean;
}

/**
 * Claims a `'completed'` bounty's scrip and guaranteed Tier-appropriate gear reward into `inv`.
 * Mutates `inv` in place (per simulation Inventory convention) and returns an updated `HubBountiesState`.
 */
export function claimBountyReward(
  state: HubBountiesState,
  bountyId: string,
  inv: InventoryState,
): ClaimBountyResult {
  const index = state.bounties.findIndex((b) => b.id === bountyId);
  if (index < 0) {
    return {
      ok: false,
      reason: 'not_found',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  const target = state.bounties[index];
  if (!target) {
    return {
      ok: false,
      reason: 'not_found',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  if (target.status === 'active') {
    return {
      ok: false,
      reason: 'not_completed',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  if (target.status === 'claimed') {
    return {
      ok: false,
      reason: 'already_claimed',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }

  const rewardRng = createRng(deriveSeed(state.seed, `bounty-claim:${state.runCount}:${target.id}`));
  const item = generateItem(rewardRng, inv, {
    tier: target.rewardTier,
    level: target.rewardLevel,
    kind: target.rewardSlot,
  });

  inv.currencies.scrip += target.rewardScrip;
  const itemAddedToBag = addItem(inv, item);

  const nextBounties = state.bounties.map((b, i) => (i === index ? { ...b, status: 'claimed' as const } : b));

  return {
    ok: true,
    reason: 'claimed',
    state: { ...state, bounties: nextBounties },
    scripAwarded: target.rewardScrip,
    item,
    itemAddedToBag,
  };
}

export interface ClaimAllBountiesResult {
  readonly state: HubBountiesState;
  readonly claimedIds: readonly string[];
  readonly totalScripAwarded: number;
  readonly items: readonly Item[];
}

export function claimAllCompletedBounties(
  state: HubBountiesState,
  inv: InventoryState,
): ClaimAllBountiesResult {
  let current = state;
  const claimedIds: string[] = [];
  let totalScripAwarded = 0;
  const items: Item[] = [];

  for (const bounty of state.bounties) {
    if (bounty.status !== 'completed') continue;
    const res = claimBountyReward(current, bounty.id, inv);
    if (res.ok) {
      current = res.state;
      claimedIds.push(bounty.id);
      totalScripAwarded += res.scripAwarded;
      if (res.item) items.push(res.item);
    }
  }

  return { state: current, claimedIds, totalScripAwarded, items };
}

/* ---------- Wing Checkpoints & Direct Deployment ---------- */

export function isValidSector1Wing(wing: number): wing is Sector1WingIndex {
  return Number.isInteger(wing) && wing >= 1 && wing <= SECTOR1_WING_COUNT;
}

export function getSector1WingSpec(wing: Sector1WingIndex): Sector1WingSpec {
  const spec = SECTOR1_WINGS[wing - 1];
  if (!spec) throw new RangeError(`invalid Sector 01 wing index: ${wing}`);
  return spec;
}

export function validateWingDeployment(
  highestUnlockedWing: Sector1WingIndex,
  targetWing: number,
): WingDeploymentValidation {
  if (!isValidSector1Wing(targetWing)) {
    return {
      ok: false,
      requestedWing: targetWing,
      resolvedWing: 1,
      wingSpec: getSector1WingSpec(1),
      reason: 'invalid_wing',
    };
  }
  if (targetWing > highestUnlockedWing) {
    return {
      ok: false,
      requestedWing: targetWing,
      resolvedWing: highestUnlockedWing,
      wingSpec: getSector1WingSpec(highestUnlockedWing),
      reason: 'checkpoint_locked',
    };
  }
  return {
    ok: true,
    requestedWing: targetWing,
    resolvedWing: targetWing,
    wingSpec: getSector1WingSpec(targetWing),
    reason: 'ok',
  };
}

export function unlockWingCheckpoint(state: HubBountiesState, wing: number): HubBountiesState {
  if (!isValidSector1Wing(wing)) {
    throw new RangeError(`Sector 01 wing checkpoint must be an integer 1..5, received ${wing}`);
  }
  if (wing <= state.highestUnlockedWing) {
    return state;
  }
  return {
    ...state,
    highestUnlockedWing: wing,
  };
}

export interface SelectDeployWingResult {
  readonly ok: boolean;
  readonly reason: 'ok' | 'invalid_wing' | 'checkpoint_locked';
  readonly state: HubBountiesState;
  readonly wing: Sector1WingIndex;
}

export function selectDeployWing(state: HubBountiesState, targetWing: number): SelectDeployWingResult {
  const validation = validateWingDeployment(state.highestUnlockedWing, targetWing);
  if (!validation.ok) {
    return {
      ok: false,
      reason: validation.reason,
      state,
      wing: state.selectedDeployWing,
    };
  }
  return {
    ok: true,
    reason: 'ok',
    state: {
      ...state,
      selectedDeployWing: validation.resolvedWing,
    },
    wing: validation.resolvedWing,
  };
}

export function getWingDeploymentOptions(state: HubBountiesState): Sector1DeploymentOption[] {
  return SECTOR1_WINGS.map((spec) => ({
    wing: spec.wing,
    id: spec.id,
    name: spec.name,
    threatLabel: spec.threatLabel,
    recommendedLevel: spec.recommendedLevel,
    unlocked: spec.wing <= state.highestUnlockedWing,
    isLatestCheckpoint: spec.wing === state.highestUnlockedWing,
    selected: spec.wing === state.selectedDeployWing,
  }));
}

/* ---------- Sector 01 Threat Dossier ---------- */

/**
 * Deterministically selects `count` active Sector 01 Rare enemy affixes for `(seed, runCount)`.
 */
export function selectActiveSector1RareAffixes(seed: number, runCount: number, count = 3): RareAffixIntel[] {
  const clampedCount = Math.max(1, Math.min(SECTOR1_RARE_AFFIXES.length, Math.floor(count)));
  const rng = createRng(deriveSeed(seed | 0, `sector1-rare-affixes:${Math.max(0, Math.floor(runCount))}`));
  const pool = [...SECTOR1_RARE_AFFIXES];
  rng.shuffle(pool);
  return pool.slice(0, clampedCount);
}

/**
 * Builds the Sector 01 Threat Dossier payload consumed by the Outpost-04 Dispatch & Bounty HUD.
 */
export function buildSector1ThreatDossier(
  state: HubBountiesState,
  input: ThreatDossierInput = {},
): Sector1ThreatDossier {
  const activeRareAffixes = input.activeAffixIds
    ? input.activeAffixIds.map((id) => RARE_AFFIX_BY_ID[id])
    : selectActiveSector1RareAffixes(state.seed, state.runCount, input.activeAffixCount ?? 3);

  const rarityStatus = resolveProgressiveRarityStatus(input);
  const defeated = Boolean(input.sector1BossDefeated) || (input.sectorsCleared ?? 0) >= 1;

  return {
    sectorId: 'corroded_noir',
    sectorLabel: 'SECTOR 01 // CORRODED NOIR',
    seed: state.seed,
    runCount: state.runCount,
    activeRareAffixes,
    allRareAffixes: SECTOR1_RARE_AFFIXES,
    capstoneBoss: {
      ...SECTOR1_CAPSTONE_BOSS,
      defeated,
    },
    rarityStatus,
    deployment: {
      highestUnlockedWing: state.highestUnlockedWing,
      selectedDeployWing: state.selectedDeployWing,
      options: getWingDeploymentOptions(state),
    },
  };
}
