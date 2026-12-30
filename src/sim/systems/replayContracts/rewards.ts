/**
 * Reward targets of the contracts. Each doubles the weight of one kind of reward inside the pool a kill
 * could draw from anyway, then normalises: a target with share p gets 2p / (1 + p) and everything else
 * shrinks to fit. A roll is only ever exchanged for another one, never added, and all draws here come from
 * a stream of their own.
 */
import type { Entity } from 'koota';
import { createRng, deriveSeed, linear, type Rng } from '../../core';
import { ACT2_REWARD_PROFILES } from '../../enemies';
import {
  AFFIX_BY_ID,
  affixPool,
  DROP_TABLE,
  type DropRoll,
  ELITE_SCRIP_MULT,
  ELITE_TAPE_BONUS,
  ELITE_TAPE_MULT,
  generateItem,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  levelScale,
  makeAffix,
  makeGem,
  REDACTION_CHANCE,
  REDACTION_ELITE_MULT,
  recomputeValue,
  TAPE_BASE,
  TAPE_PER_LEVEL,
  tierWeights,
  VALUE_GROWTH,
} from '../../items';
import type { EnemyKind } from '../../level';
import { ID_MASK } from '../enemies/shared';
import { run, type SimInternal } from '../internal';
import { hasContract } from './active';
import { CONTRACT_TUNING } from './tuning';

/** What the rolls of one kill were drawn for. */
export interface RewardSource {
  readonly entity: Entity;
  readonly kind: EnemyKind;
  readonly level: number;
  /** Paid as an elite. */
  readonly elite: boolean;
  /** The separately spawned boss of the Zone. */
  readonly zoneBoss: boolean;
}

/** Chance to exchange a non-target roll so that a target of share `p` ends at 2p / (1 + p). */
export const exchangeChance = (p: number): number => (p > 0 && p < 1 ? p / (1 + p) : 0);

const { tape: TAPE_WORTH, key: KEY_WORTH } = CONTRACT_TUNING.worthInScrip;

/** Share of materials in the expected currency value of such a kill, 0 to 1. */
export function materialShare(
  source: Pick<RewardSource, 'kind' | 'level' | 'elite'>,
  friction: number,
  foundry: boolean,
): number {
  const { kind, level, elite } = source;
  let scrip: number;
  let materials: number;
  if (foundry) {
    const p = ACT2_REWARD_PROFILES[elite ? 'act2_elite' : 'act2_common'];
    scrip = (p.scripMin + p.scripMax) / 2;
    materials = ((p.tapeMin + p.tapeMax) / 2) * TAPE_WORTH + p.redactionChance * KEY_WORTH;
  } else {
    const table = DROP_TABLE[kind];
    scrip =
      ((table.scrip[0] + table.scrip[1] + 1) / 2) *
      levelScale(level, VALUE_GROWTH) *
      (elite ? ELITE_SCRIP_MULT : 1);
    const tape =
      (table.tape + (elite ? ELITE_TAPE_BONUS : 0)) *
      linear(TAPE_BASE, TAPE_PER_LEVEL, level) *
      (elite ? ELITE_TAPE_MULT : 1);
    const keys = (Math.max(0, friction) / 100) * REDACTION_CHANCE * (elite ? REDACTION_ELITE_MULT : 1);
    materials = tape * TAPE_WORTH + keys * KEY_WORTH;
  }
  return materials / (scrip + materials);
}

/** A whole number that keeps the average of `amount`. */
const rounded = (rng: Rng, amount: number): number =>
  Math.floor(amount) + (rng.chance(amount - Math.floor(amount)) ? 1 : 0);

function favourMaterials(rng: Rng, rolls: DropRoll[], p: number): void {
  for (const roll of rolls) {
    if (roll.what === 'scrip') roll.amount = Math.max(1, rounded(rng, roll.amount / (1 + p)));
    else if (roll.what === 'tape' || roll.what === 'redaction')
      roll.amount = Math.max(1, rounded(rng, (roll.amount * CONTRACT_TUNING.targetWeight) / (1 + p)));
  }
}

const isGear = (item: Item | null): item is Item =>
  item !== null && (ITEM_SLOTS as readonly string[]).includes(item.kind);

/** Lenses and Cues stand in the pool of Rare and lower gear; relics and better are never exchanged. */
function favourGems(rng: Rng, rolls: DropRoll[]): void {
  const { gemWeight, slotWeight, targetWeight } = CONTRACT_TUNING;
  // The weight is already doubled here: outside this contract enemies carry none.
  const share = (targetWeight * gemWeight) / (slotWeight + targetWeight * gemWeight);
  for (const roll of rolls) {
    if (!isGear(roll.item) || roll.item.tier > 3 || !rng.chance(share)) continue;
    const { id, level, tier } = roll.item;
    roll.item = makeGem(rng, { nextId: id }, rng.chance(0.5) ? 'lens' : 'cue', level, tier);
  }
}

const RARE_GROUPS = ['conditional', 'refund'] as const;
const isRareAffix = (id: string): boolean =>
  RARE_GROUPS.some((group) => AFFIX_BY_ID.get(id)?.group === group);

/** Conditional and refund affixes, each only where slot, class and rarity already allow it. */
function favourAffixes(rng: Rng, item: Item): void {
  const kind = item.kind as ItemSlot;
  const pool = affixPool(kind, item.weaponClass, item.tier);
  const rare = affixPool(kind, item.weaponClass, item.tier, RARE_GROUPS);
  const chance = exchangeChance(rare.length / Math.max(1, pool.length));
  if (chance === 0) return;
  let changed = false;
  item.affixes.forEach((affix, i) => {
    const ordinary = pool.some((d) => d.id === affix.id) && !isRareAffix(affix.id);
    if (!ordinary || !rng.chance(chance)) return;
    const free = rare.filter((d) => !item.affixes.some((a) => a.id === d.id));
    if (free.length === 0) return;
    item.affixes[i] = makeAffix(rng, rng.pick(free), item.level);
    changed = true;
  });
  if (changed) recomputeValue(item);
}

/** Share of Artifacts among the items of such a kill; 0 below the level that unlocks them. */
function artifactShare(source: RewardSource, characterLevel: number, friction: number, foundry: boolean) {
  const weights = tierWeights({
    level: characterLevel,
    elite: source.elite,
    campaignEliteSource: foundry ? 'foundry_elite' : 'campaign_elite',
    friction,
    boss: source.zoneBoss,
  });
  const single = weights[6] / Object.values(weights).reduce((sum, w) => sum + w, 0);
  const rolls = foundry || source.zoneBoss ? 1 : DROP_TABLE[source.kind].tierRolls;
  return 1 - (1 - single) ** rolls;
}

function favourArtifacts(rng: Rng, rolls: DropRoll[], share: number, friction: number): void {
  const chance = exchangeChance(share);
  for (const roll of rolls) {
    if (!isGear(roll.item) || roll.item.tier === 6 || !rng.chance(chance)) continue;
    const { id, level } = roll.item;
    const kind = roll.item.kind as ItemSlot;
    roll.item = generateItem(rng, { nextId: id }, { level, tier: 6, kind, friction });
    roll.tier = 6;
  }
}

/** Applies the reward targets of the active contracts to what one kill drops. Changes `rolls`. */
export function targetRewards(sim: SimInternal, source: RewardSource, rolls: DropRoll[]): void {
  const has = (id: Parameters<typeof hasContract>[1]) => hasContract(sim, id);
  if (!has('overpopulation') && !has('blackout') && !has('hierarchy') && !has('corruption')) return;
  const rng = createRng(deriveSeed(sim.level.seed, `contract-loot:${Number(source.entity) & ID_MASK}`));
  const { level, friction } = run(sim.world);
  const foundry = sim.sector2EntityMeta?.[Number(source.entity)] !== undefined;
  if (has('overpopulation')) favourMaterials(rng, rolls, materialShare(source, friction, foundry));
  if (has('corruption'))
    favourArtifacts(rng, rolls, artifactShare(source, Math.max(1, level), friction, foundry), friction);
  if (has('blackout')) favourGems(rng, rolls);
  if (has('hierarchy')) for (const { item } of rolls) if (isGear(item)) favourAffixes(rng, item);
}
