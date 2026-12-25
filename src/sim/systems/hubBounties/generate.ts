/** Draws the bounties of a shift, the same for the same seed. */

import { createRng, deriveSeed } from '../../core';
import { capTierForLevel, ITEM_SLOTS, MAX_LEVEL, maxEligibleTierForLevel, type Tier } from '../../items';
import { BOUNTY_TEMPLATES, RENAMED_BOUNTY_TITLES, SHIFT_BOUNTY_COUNT } from './bounties.data';
import { MAX_BOUNTY_REWARD_SCRIP } from './schema';
import type { HubBountiesState, ShiftBounty } from './types';
import type { Sector1WingIndex } from './wings.data';

export interface GenerateShiftBountiesOptions {
  /** The character's level. */
  readonly level?: number;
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
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(opts.level ?? 1)));
  const ceiling = maxEligibleTierForLevel(level);

  const rng = createRng(deriveSeed(safeSeed, `hub-bounties:${safeRunCount}`));
  const pool = [...BOUNTY_TEMPLATES];
  rng.shuffle(pool);
  const picked = pool.slice(0, SHIFT_BOUNTY_COUNT);

  return picked.map((tpl, index) => {
    const rawTarget = rng.int(tpl.targetRange[0], tpl.targetRange[1]);
    const target = tpl.kind === 'extract_scrip' ? Math.round(rawTarget / 10) * 10 : rawTarget;
    const title = rng.pick(tpl.titles);
    const rewardSlot = rng.pick(ITEM_SLOTS);
    const rewardTier = (tpl.highTierBias || rng.chance(0.65) ? ceiling : Math.max(1, ceiling - 1)) as Tier;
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

/** Lowers rewards of a stored board that were promised under the older, looser rarity rule. */
export function capBountyRewards(state: HubBountiesState, characterLevel: number): HubBountiesState {
  return {
    ...state,
    bounties: state.bounties.map((b) => ({
      ...b,
      rewardTier: capTierForLevel(b.rewardTier, characterLevel),
      rewardScrip: Math.max(1, Math.min(MAX_BOUNTY_REWARD_SCRIP, Math.floor(b.rewardScrip))),
      rewardLevel: Math.max(1, Math.min(MAX_LEVEL, Math.floor(b.rewardLevel))),
    })),
  };
}

/** Gives a stored board the texts of today. */
export function currentBountyTexts(state: HubBountiesState): HubBountiesState {
  return {
    ...state,
    bounties: state.bounties.map((b) => ({
      ...b,
      title: RENAMED_BOUNTY_TITLES[b.title] ?? b.title,
      description: BOUNTY_TEMPLATES.find((t) => t.kind === b.kind)?.describe(b.target) ?? b.description,
    })),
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
