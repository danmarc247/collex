/**
 * Keeps the charts and their drawing library (d3) out of the start download. They load right after the
 * HUD is built, so they are there before a player opens the screen; until then their places are empty.
 */
import type { ItemSlot } from '../../../sim/items';
import type { CharacterModel } from '../character/model';
import type { Ticker } from '../character/ticker';

export function createLazyCharts(ticker: Ticker, places: { viz: HTMLElement; waterfall: HTMLElement }) {
  let charts: ReturnType<typeof import('./charts').createCharts> | null = null;
  let loading = false;
  let model: CharacterModel | null = null;
  let slot: ItemSlot | null = null;
  let disposed = false;

  async function load(): Promise<void> {
    if (charts || loading || disposed) return;
    loading = true;
    try {
      const { createCharts } = await import('./charts');
      if (disposed) return;
      charts = createCharts(ticker);
      places.viz.replaceChildren(charts.viz);
      places.waterfall.replaceChildren(charts.waterfall);
      if (model) charts.update(model);
      if (slot) charts.focusSlot(slot);
    } catch (err) {
      console.error('The charts of the character screen did not load', err);
    } finally {
      loading = false;
    }
  }
  void load();

  return {
    /** Tries again when the first download failed. */
    load,
    update(m: CharacterModel): void {
      model = m;
      charts?.update(m);
    },
    focusSlot(s: ItemSlot | null): void {
      slot = s;
      charts?.focusSlot(s);
    },
    dispose(): void {
      disposed = true;
    },
  };
}
