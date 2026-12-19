/**
 * GEAR tab telemetry strip of the inventory: a compact posable K-04 figure, the stat radar (base, build
 * and the previewed swap) and the swap-delta chart for the hovered or focused bag item. The drawing
 * lives in `character/`; D3 comes in through its narrow sub-packages only (`d3-scale`, `d3-shape`,
 * `d3-selection`, `d3-interpolate`, `d3-ease`).
 */
import { markUsed } from '../../engine/libraryRegistry';
import type { ItemSlot } from '../../sim/items/types';
import { createAvatar } from './character/avatar';
import { createCompareChart } from './character/compareChart';
import type { CharacterModel } from './character/model';
import { createRadar } from './character/radar';
import type { Ticker } from './character/ticker';
import { h } from './dom';

export interface InventoryViz {
  readonly el: HTMLElement;
  update(m: CharacterModel): void;
  focusSlot(slot: ItemSlot | null): void;
}

export function createInventoryViz(ticker: Ticker): InventoryViz {
  markUsed('d3');
  const avatar = createAvatar(ticker, { width: 160, height: 190, scale: 1.2, callouts: false });
  const radar = createRadar(ticker, { size: 200, label: 'Build profile' });
  const compare = createCompareChart();
  const el = h(
    'div',
    { class: 'inv-viz' },
    h('div', { class: 'inv-viz-box' }, avatar.el),
    h('div', { class: 'inv-viz-box' }, radar.el),
    compare.el,
  );
  return {
    el,
    update(m) {
      avatar.update(m.equipped);
      radar.update(m.radar);
      compare.update(m.preview?.item ?? null, m.preview?.deltas ?? [], m.stats);
    },
    focusSlot: (slot) => avatar.focus(slot),
  };
}
