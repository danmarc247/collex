/** Currencies, the character sheet and the stations' stock, copied only when they change. */
import type { TraitRecord } from 'koota';
import type { Currencies } from '../../sim/items';
import { equipmentSheet } from '../../sim/systems';
import type { Inventory, VendorStock } from '../../sim/world/traits';
import type { HudState } from '../contracts/hudState';

export function createInventoryFeed() {
  let currencies: Currencies | null = null;
  let stock: HudState['stock'] | null = null;
  let lastCatalysts: TraitRecord<typeof Inventory>['sovereignCatalysts'];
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
    /** Worked out again only when the equipment or permanent rewards change. */
    sheet(
      worn: TraitRecord<typeof Inventory>['equipped'],
      catalysts?: TraitRecord<typeof Inventory>['sovereignCatalysts'],
    ): HudState['sheet'] {
      if (worn !== equipped || catalysts !== lastCatalysts) {
        lastCatalysts = catalysts;
        equipped = worn;
        cachedSheet = equipmentSheet(worn, catalysts);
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
