/**
 * Fixed prices of the workshop, all from what plain gear of the item's level pays as salvage:
 *
 *   extract    Alloy & Bolts   one Common (the donor itself pays nothing, so the order never earns)
 *   imprint    Scrip           one Common, at the rate of the Foundry press (60 Scrip for 6 Alloy & Bolts)
 *   protect    Alloy & Bolts   one Uncommon
 *   overclock  Cipher Keys     one
 *   reroll     Scrip           by level and tier, the price the terminal always had (`rerollCost`)
 */
import { type Item, salvageYield } from '../../items';
import type { CurrencyCost } from '../outpostServices/ids';
import { rerollCost } from '../pricing';

/** What the Foundry press takes for one piece of Alloy & Bolts. */
export const SCRIP_PER_ALLOY = 10;

const cost = (part: Partial<CurrencyCost>): CurrencyCost => ({ scrip: 0, tape: 0, redactions: 0, ...part });

export const FREE = cost({});
export const extractCost = (item: Item) => cost({ tape: salvageYield(item.level, 1) });
export const imprintCost = (item: Item) => cost({ scrip: SCRIP_PER_ALLOY * salvageYield(item.level, 1) });
export const protectCost = (item: Item) => cost({ tape: salvageYield(item.level, 2) });
export const overclockCost = () => cost({ redactions: 1 });
export const paidRollCost = (item: Item) => cost({ scrip: rerollCost(item) });
