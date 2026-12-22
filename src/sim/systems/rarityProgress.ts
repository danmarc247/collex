import { type DropRoll, generateItem, maxEligibleTierForLevel, type Tier } from '../items';
import {
  type BossMilestoneId,
  createRarityPacingState,
  type RarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from '../items/rarityPacing';
import { inventory, run, type SimInternal } from './internal';

declare module '../sim' {
  interface Sim {
    /** Dry spell counter and first boss kills. Missing until the first item falls or a save has it. */
    rarityPacing?: RarityPacingState;
  }
}

/** The last Zone of each Sector: its boss gives the Sector's one-time reward. */
const MILESTONE_OF_ZONE: Readonly<Record<string, BossMilestoneId>> = {
  cyanotype_vault: 'inst1_capstone',
  amber_dew: 'inst2_foundry',
  polarized_prism: 'inst3_gallery',
  frost_monolith: 'inst4_bleach',
  synaptic_cortex: 'inst5_finale',
};

/** Restores the counters of a save. A stored ceiling is ignored: the character's level gives it. */
export function initRarityPacing(
  sim: SimInternal,
  save?: { readonly rarityPacing?: RarityPacingState },
): void {
  if (save?.rarityPacing) sim.rarityPacing = structuredClone(save.rarityPacing);
}

export const rarityPacingOf = (sim: SimInternal): RarityPacingState =>
  sim.rarityPacing ?? createRarityPacingState();

/**
 * Counts the dry spell over the items of one kill and pays the first kill of a Sector boss. Neither
 * gives anything above the ceiling of the character's level. `bossZone` is the Zone whose boss died.
 * Changes `rolls`.
 */
export function paceRarity(
  sim: SimInternal,
  rolls: DropRoll[],
  enemyLevel: number,
  bossZone: string | null,
): void {
  const { level: characterLevel, friction } = run(sim.world);
  const raise = (tier: Tier, old?: DropRoll): DropRoll => {
    const item = generateItem(sim.rng.loot, inventory(sim.world), {
      level: enemyLevel,
      tier,
      friction,
      kind: old?.item?.kind === 'prop' ? undefined : old?.item?.kind,
    });
    return { what: 'item', amount: 1, tier, item };
  };

  let state = rarityPacingOf(sim);
  const milestone = bossZone ? MILESTONE_OF_ZONE[bossZone] : undefined;
  if (milestone && !state.bossMilestones[milestone]) {
    const first = recordBossMilestoneKill(state, milestone, characterLevel);
    state = first.state;
    const guaranteed = first.guaranteedTier ?? 1;
    const best = rolls.reduce((b, r, i) => (r.item && r.item.tier > (rolls[b]?.tier ?? -1) ? i : b), -1);
    if (best < 0) rolls.push(raise(guaranteed));
    else if ((rolls[best]?.item?.tier ?? 0) < guaranteed) rolls[best] = raise(guaranteed, rolls[best]);
  }

  const chase = maxEligibleTierForLevel(characterLevel);
  if (chase > 1) {
    for (const [i, roll] of rolls.entries()) {
      if (!roll.item) continue;
      const outcome = recordDropForPity(state.pity, roll.item.tier, chase);
      state = { ...state, pity: outcome.pity };
      if (outcome.pityTriggered) rolls[i] = raise(outcome.tier, roll);
    }
  }
  sim.rarityPacing = state;
}
