import type { EnemyKind } from '../level/schema';
import type { Rng } from '../rng';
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
  STARTER_SCRIP,
  STARTER_STIMS,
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
  /** A boss: the tier weights also take `TIER_BOSS_MULT` (on top of the elite multipliers). */
  boss?: boolean;
  level: number;
  friction: number;
  compliance: number;
  scripPct: number;
}

/** What one slain enemy drops. Elites always drop scrip and at least one item. */
export function rollDrops(rng: Rng, inv: InventoryState, ctx: DropContext): DropRoll[] {
  const table = DROP_TABLE[ctx.enemyKind];
  const level = clampLevel(ctx.level);
  const friction = Math.max(0, Math.min(100, ctx.friction));
  const out: DropRoll[] = [];
  const boss = ctx.boss === true;

  let scrip = rng.range(table.scrip[0], table.scrip[1] + 1) * levelScale(level, VALUE_GROWTH);
  if (ctx.elite) scrip *= ELITE_SCRIP_MULT;
  scrip *= 1 + Math.max(0, ctx.scripPct) / 100;
  out.push({ what: 'scrip', amount: Math.max(1, Math.floor(scrip)), tier: 0, item: null });

  const itemChance = Math.min(1, table.item * (1 + Math.max(0, ctx.compliance) / COMPLIANCE_LOOT_DIVISOR));
  if (ctx.elite || rng.chance(itemChance)) {
    let tier = rollTier(rng, { level, elite: ctx.elite, boss, friction });
    for (let i = 1; i < table.tierRolls; i++) {
      tier = Math.max(tier, rollTier(rng, { level, elite: ctx.elite, boss, friction })) as Tier;
    }
    const item = generateItem(rng, inv, { level, tier, friction });
    out.push({ what: 'item', amount: 1, tier: item.tier, item });
  }

  if (rng.chance(table.stim + (ctx.elite ? ELITE_STIM_BONUS : 0))) {
    out.push({ what: 'stim', amount: 1, tier: 0, item: null });
  }

  if (rng.chance(table.tape + (ctx.elite ? ELITE_TAPE_BONUS : 0))) {
    const amount = Math.max(
      1,
      Math.round((TAPE_BASE + TAPE_PER_LEVEL * level) * (ctx.elite ? ELITE_TAPE_MULT : 1)),
    );
    out.push({ what: 'tape', amount, tier: 0, item: null });
  }

  if (friction > 0) {
    const chance = (friction / 100) * REDACTION_CHANCE * (ctx.elite ? REDACTION_ELITE_MULT : 1);
    if (rng.chance(chance)) {
      out.push({
        what: 'redaction',
        amount: 1 + Math.floor(friction / REDACTION_FRICTION_STEP),
        tier: 0,
        item: null,
      });
    }
  }
  return out;
}

/** A fresh run's inventory: a Tier 1 halberd equipped, the other classes in the bag. */
export function starterInventory(rng: Rng): InventoryState {
  const inv: InventoryState = {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: STARTER_STIMS,
    currencies: { scrip: STARTER_SCRIP, tape: 0, redactions: 0 },
    nextId: 1,
  };
  const make = (weaponClass: 'halberd' | 'baton' | 'shotgun' | 'rifle', base: string) =>
    generateItem(rng, inv, { tier: 1, level: 1, kind: 'weapon', weaponClass, base });
  inv.equipped.weapon = make('halberd', 'rebar_halberd');
  inv.items.push(
    make('baton', 'shock_baton'),
    make('shotgun', 'pneumatic_shotgun'),
    make('rifle', 'telephoto_rifle'),
  );
  return inv;
}
