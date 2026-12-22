/** Paying for outpost services. */

import type { Currencies } from '../../items';
import type { CurrencyCost } from './ids';

export function canAffordServiceCost(
  currencies: Readonly<Currencies>,
  cost: Readonly<CurrencyCost>,
): boolean {
  return (
    Number.isFinite(currencies.scrip) &&
    Number.isFinite(currencies.tape) &&
    Number.isFinite(currencies.redactions) &&
    currencies.scrip >= cost.scrip &&
    currencies.tape >= cost.tape &&
    currencies.redactions >= cost.redactions
  );
}

export function spendServiceCost(currencies: Currencies, cost: Readonly<CurrencyCost>): void {
  currencies.scrip -= cost.scrip;
  currencies.tape -= cost.tape;
  currencies.redactions -= cost.redactions;
}
