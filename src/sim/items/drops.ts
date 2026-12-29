import type { EnemyKind } from '../../shared';
import type { Rng } from '../core';
import { linear, stepped } from '../core';
import { generateItem } from './generate';
import { rollTier } from './tier';
import {
  COMPLIANCE_LOOT_DIVISOR,
  clampLevel,
  DROP_TABLE,
  ELITE_SCRIP_MULT,
  ELITE_STIM_BONUS,
  ELITE_TAPE_BONUS,
  ELITE_TAPE_MULT,
  levelScale,
  REDACTION_CHANCE,
  REDACTION_ELITE_MULT,
  REDACTION_FRICTION_STEP,
  REDACTION_PER_STEP,
  TAPE_BASE,
  TAPE_PER_LEVEL,
  VALUE_GROWTH,
} from './tuning';
import type { InventoryState, Item, Tier } from './types';

export interface DropRoll {
  what: 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
  amount: number;
  tier: Tier | 0;
  item: Item | null;
}

export interface DropContext {
  enemyKind: EnemyKind;
  elite: boolean;
  /** The enemy's level: item level, item power and amounts. */
  level: number;
  /** The character's level: the only thing that decides the rarity. */
  characterLevel: number;
  friction: number;
  compliance: number;
  scripPct: number;
  /** Default: what the table says. Stims never change. */
  lootMult?: LootMult;
}

/** Factors on the expected items, and on the expected Scrip, tape and redactions. */
export interface LootMult {
  readonly items: number;
  readonly material: number;
  /** Placed campaign enemies use a single elite reward and campaign rarity. */
  readonly campaign?: boolean;
}

export const NO_LOOT_MULT: LootMult = { items: 1, material: 1 };

/** A whole number whose average is `expected`: 2.3 gives 2, and 3 in three of ten cases. */
export function wholeTimes(rng: Rng, expected: number): number {
  const whole = Math.floor(expected);
  return expected > whole && rng.chance(expected - whole) ? whole + 1 : whole;
}

/** What one slain enemy drops. Elites always drop scrip and at least one item. */
export function rollDrops(rng: Rng, inv: InventoryState, ctx: DropContext): DropRoll[] {
  const table = DROP_TABLE[ctx.enemyKind];
  const level = clampLevel(ctx.level);
  const friction = Math.max(0, Math.min(100, ctx.friction));
  const lootMult = ctx.lootMult ?? NO_LOOT_MULT;
  const out: DropRoll[] = [];

  let scrip = rng.range(table.scrip[0], table.scrip[1] + 1) * levelScale(level, VALUE_GROWTH);
  if (ctx.elite) scrip *= ELITE_SCRIP_MULT;
  scrip *= (1 + Math.max(0, ctx.scripPct) / 100) * lootMult.material;
  out.push({ what: 'scrip', amount: Math.max(1, Math.floor(scrip)), tier: 0, item: null });

  const itemChance = Math.min(1, table.item * (1 + Math.max(0, ctx.compliance) / COMPLIANCE_LOOT_DIVISOR));
  const items = wholeTimes(rng, (ctx.elite ? 1 : itemChance) * lootMult.items);
  const tierContext = {
    level: ctx.characterLevel,
    elite: ctx.elite,
    campaignEliteSource: lootMult.campaign ? ('campaign_elite' as const) : undefined,
    friction,
  };
  for (let n = 0; n < items; n++) {
    let tier = rollTier(rng, tierContext);
    for (let i = 1; i < table.tierRolls; i++) {
      tier = Math.max(tier, rollTier(rng, tierContext)) as Tier;
    }
    const item = generateItem(rng, inv, { level, tier, friction });
    out.push({ what: 'item', amount: 1, tier: item.tier, item });
  }

  if (rng.chance(table.stim + (ctx.elite ? ELITE_STIM_BONUS : 0))) {
    out.push({ what: 'stim', amount: 1, tier: 0, item: null });
  }

  const tapeDrops = wholeTimes(rng, (table.tape + (ctx.elite ? ELITE_TAPE_BONUS : 0)) * lootMult.material);
  if (tapeDrops > 0) {
    const each = Math.max(
      1,
      Math.round(linear(TAPE_BASE, TAPE_PER_LEVEL, level) * (ctx.elite ? ELITE_TAPE_MULT : 1)),
    );
    const amount = each * tapeDrops;
    out.push({ what: 'tape', amount, tier: 0, item: null });
  }

  if (friction > 0) {
    const chance = (friction / 100) * REDACTION_CHANCE * (ctx.elite ? REDACTION_ELITE_MULT : 1);
    const redactionDrops = wholeTimes(rng, chance * lootMult.material);
    if (redactionDrops > 0) {
      out.push({
        what: 'redaction',
        amount: stepped(1, REDACTION_PER_STEP, friction, REDACTION_FRICTION_STEP) * redactionDrops,
        tier: 0,
        item: null,
      });
    }
  }
  return out;
}

/** What a new character owns: one equipped Tier 1 halberd with its skill. Bag, stims and money are empty. */
export function starterInventory(rng: Rng): InventoryState {
  const inv: InventoryState = {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 0,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    nextId: 1,
  };
  const weapon = generateItem(rng, inv, {
    tier: 1,
    level: 1,
    kind: 'weapon',
    weaponClass: 'halberd',
    base: 'rebar_halberd',
  });
  if (!weapon.grantedSkills?.length) weapon.grantedSkills = ['rebar_sweep'];
  inv.equipped.weapon = weapon;
  return inv;
}
