/** The price of the paradox affixes that Outpost V rolls: it always counts while the item is worn. */
import { PARADOX_AFFIX_BY_ID, type ParadoxAffixSpec } from './craftingParadox/paradoxAffixes.data';
import { type InventoryState, ITEM_SLOTS, type StatKey } from './types';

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
  for (const slot of ITEM_SLOTS)
    for (const affix of equipped[slot]?.affixes ?? []) {
      const down = paradoxSpec(affix.id)?.doubleEdged;
      switch (down?.downsideStat) {
        case 'damageTakenPct':
        case 'energyRegenPct':
        case 'selfDamagePctOnCrit':
          out[down.downsideStat] += down.downsideValue;
      }
    }
  return out;
}
