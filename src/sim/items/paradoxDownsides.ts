/** The price of Artifacts and of the paradox affixes that Outpost V rolls: it always counts while the item is worn. */
import { PARADOX_AFFIX_BY_ID, type ParadoxAffixSpec } from './craftingParadox/paradoxAffixes.data';
import type { ParadoxDownsideStat } from './craftingParadox/rules';
import { overclockOf } from './overclocks.data';
import { DRAWBACKS } from './tierRoles.data';
import type { DrawbackDef } from './tierRoles.types';
import { type InventoryState, ITEM_SLOTS, type Item, type StatKey } from './types';

/** Downsides that are no stat of the sheet; combat and energy recovery read them. */
export interface CombatDownsides {
  damageTakenPct: number;
  energyRegenPct: number;
  /** Share of a crit's damage that K-04 loses, in percent. */
  selfDamagePctOnCrit: number;
}

export const noDownsides = (): CombatDownsides => ({
  damageTakenPct: 0,
  energyRegenPct: 0,
  selfDamagePctOnCrit: 0,
});

/** The catalog entry of an affix, or undefined for the affixes of normal drops. */
export function paradoxSpec(affixId: string): ParadoxAffixSpec | undefined {
  return PARADOX_AFFIX_BY_ID.get(affixId);
}

const drawbackOf = (item: Item | null | undefined): DrawbackDef | null =>
  item?.drawback ? DRAWBACKS[item.drawback] : null;

/** The stat the item's own drawback lowers and by how much, or null when it is none of the sheet. */
export const itemSheetDownside = (item: Item) => ofTheSheet(drawbackOf(item));
/** The same for the price of an overclock. */
export const overclockSheetDownside = (item: Item) => ofTheSheet(overclockOf(item)?.down);

function ofTheSheet(down: DrawbackDef | null | undefined): { stat: StatKey; value: number } | null {
  if (down?.stat === 'armor' || down?.stat === 'retention' || down?.stat === 'moveSpeedPct')
    return { stat: down.stat, value: down.value };
  return null;
}

/** The stat an affix lowers and by how much, or null when its downside is none of the sheet. */
export function sheetDownside(affixId: string): { stat: StatKey; value: number } | null {
  const down = paradoxSpec(affixId)?.doubleEdged;
  switch (down?.downsideStat) {
    case 'armor':
    case 'retention':
    case 'moveSpeedPct':
      return { stat: down.downsideStat, value: down.downsideValue };
    default:
      return null;
  }
}

export function combatDownsides(equipped: InventoryState['equipped']): CombatDownsides {
  const out = noDownsides();
  const add = (stat: ParadoxDownsideStat | undefined, value: number) => {
    if (stat === 'damageTakenPct' || stat === 'energyRegenPct' || stat === 'selfDamagePctOnCrit')
      out[stat] += value;
  };
  for (const slot of ITEM_SLOTS) {
    const own = drawbackOf(equipped[slot]);
    if (own) add(own.stat, own.value);
    const forced = overclockOf(equipped[slot] ?? {});
    if (forced) add(forced.down.stat, forced.down.value);
    for (const affix of equipped[slot]?.affixes ?? []) {
      const down = paradoxSpec(affix.id)?.doubleEdged;
      if (down) add(down.downsideStat, down.downsideValue);
    }
  }
  return out;
}
