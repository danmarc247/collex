/** Spec signature-tradeoffs in the live bag: gain, cost and loss of a relic stand open before equipping. */
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { EFFECT_TEXT } from '../../src/sim/items/flavor';
import { EFFECT_COST } from '../../src/sim/items/relicTradeoffs';
import { makeItem } from './characterItem';

const shots = import.meta.env.VITE_REVIEW_SHOTS;

// Scenario: Comparing a conversion against a calibrated weapon
test.each([
  [1280, 720],
  [1920, 1080],
])('Undertow Hammer against a calibrated pole-cannon at %i x %i', async (width, height) => {
  await page.viewport(width, height);
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  const hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  try {
    const worn = makeItem(1, {
      name: 'Mirror Strike Hammer',
      tier: 4,
      calibration: 5,
      effects: ['mirror_clause'],
    });
    const relic = makeItem(2, { name: 'Undertow Hammer', tier: 4, effects: ['negative_space'] });
    store.setState({
      flow: 'playing',
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      items: [relic],
      equipped: { ...store.getState().equipped, weapon: worn },
    });
    hud.toggleInventory(true);
    host.querySelector<HTMLElement>('.bag [data-item-id="2"]')?.click();
    const rows = (kind: string) => [
      ...host.querySelectorAll<HTMLElement>(`[data-testid="comparison-deltas"] [data-cmp-price="${kind}"]`),
    ];
    const text = (kind: string) => rows(kind).map((row) => row.lastElementChild?.textContent);
    expect(text('gain')).toEqual([EFFECT_TEXT.negative_space]);
    expect(text('cost')).toEqual([EFFECT_COST.negative_space]);
    expect(text('lost')).toContain(EFFECT_TEXT.mirror_clause);
    for (const row of [...rows('gain'), ...rows('cost'), ...rows('lost')]) {
      // Open without a click, named in words, and not cut off at the side.
      expect(row.closest('details')).toBeNull();
      expect(row.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(row.firstElementChild?.textContent).toMatch(/^(GAIN|COST|LOST)$/);
      expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    }
    // Gain and cost show without scrolling, above the buttons.
    const equip = [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'EQUIP');
    const edge = equip?.getBoundingClientRect().top ?? 0;
    for (const row of [...rows('gain'), ...rows('cost')])
      expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(edge);
    if (shots) await page.screenshot({ path: `${shots}/comparison-${width}.png` });
  } finally {
    hud.dispose();
    host.remove();
  }
});
