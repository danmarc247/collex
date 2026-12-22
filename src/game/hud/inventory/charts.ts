/** The drawn parts of the character screen: figure, radar, swap chart and damage waterfall. */
import type { CharacterModel } from '../character/model';
import type { Ticker } from '../character/ticker';
import { createWaterfall } from '../character/waterfall';
import { createInventoryViz } from '../inventoryViz';

export function createCharts(ticker: Ticker) {
  const viz = createInventoryViz(ticker);
  const waterfall = createWaterfall(ticker);
  return {
    viz: viz.el,
    waterfall: waterfall.el,
    focusSlot: viz.focusSlot,
    update(m: CharacterModel): void {
      viz.update(m);
      waterfall.update(m.current, m.preview?.waterfall ?? null, m.combo);
    },
  };
}
