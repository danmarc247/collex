/** Currencies, the character sheet and the stations' stock, copied only when they change. */
import type { TraitRecord } from 'koota';
import { type Currencies, sheet } from '../../sim/items';
import type { Inventory, VendorStock } from '../../sim/traits';
import type { HudState } from '../hud/state';

export function createInventoryFeed() {
  let currencies: Currencies | null = null;
  let stock: HudState['stock'] | null = null;
  let equipped: unknown = null;
  let cachedSheet: HudState['sheet'] = {};

  return {
    currencies(now: Currencies): Currencies {
      if (
        !currencies ||
        currencies.scrip !== now.scrip ||
        currencies.tape !== now.tape ||
        currencies.redactions !== now.redactions
      ) {
        currencies = { ...now };
      }
      return currencies;
    },
    /** Worked out again only when the worn items are another object. */
    sheet(worn: TraitRecord<typeof Inventory>['equipped']): HudState['sheet'] {
      if (worn !== equipped) {
        equipped = worn;
        cachedSheet = sheet(worn);
      }
      return cachedSheet;
    },
    stock(now: TraitRecord<typeof VendorStock>): HudState['stock'] {
      if (
        !stock ||
        stock.buyback !== now.buyback ||
        stock.merchant !== now.merchant ||
        stock.gaffer !== now.gaffer ||
        stock.supervisor !== now.supervisor ||
        stock.gamblePrice !== now.gamblePrice ||
        stock.stimPrice !== now.stimPrice ||
        stock.restockPrice !== now.restockPrice
      ) {
        stock = {
          buyback: now.buyback,
          merchant: now.merchant,
          gaffer: now.gaffer,
          supervisor: now.supervisor,
          gamblePrice: now.gamblePrice,
          stimPrice: now.stimPrice,
          restockPrice: now.restockPrice,
        };
      }
      return stock;
    },
  };
}
