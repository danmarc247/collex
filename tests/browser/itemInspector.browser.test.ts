import { expect, test, vi } from 'vitest';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { generateItem, starterInventory, type Tier } from '../../src/sim/items';
import { affixText } from '../../src/sim/items/describe';
import { createRng } from '../../src/sim/rng';

import { makeItem } from './characterItem';

function mount() {
  const command = vi.fn();
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const hud = createHud(host, store, {
    command,
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  return { host, hud, store, command };
}

test('Not enough Tape: the selected calibration updates when only the balance changes', () => {
  const { host, store, hud, command } = mount();
  try {
    const currencies = { tape: 9, scrip: 0, redactions: 0 };
    store.setState({
      flow: 'playing',
      openStation: 'proptable',
      items: [makeItem(7, { level: 10 })],
      currencies,
    });
    hud.toggleInventory(true);
    host.querySelector<HTMLElement>('.bag [data-item-id="7"]')?.click();
    const button = () => host.querySelector<HTMLButtonElement>('[data-key="insp:cal"]');
    expect(button()?.getAttribute('aria-disabled')).toBe('true');
    expect(button()?.getAttribute('aria-label')).toContain('12 Alloy & Bolts');
    const price = () => host.querySelector('.inspector [data-testid=item-action-price]')?.textContent;
    expect(price()).toBe('12 Alloy & Bolts · 3 missing');
    store.setState({ currencies: { ...currencies, tape: 12 } });
    expect(button()?.getAttribute('aria-disabled')).toBeNull();
    expect(price()).toBe('12 Alloy & Bolts');
    button()?.click();
    expect(command).toHaveBeenCalledExactlyOnceWith({ type: 'calibrate', itemId: 7 });
    command.mockClear();
    store.setState({ currencies });
    expect(button()?.getAttribute('aria-disabled')).toBe('true');
    button()?.click();
    expect(command).not.toHaveBeenCalled();
  } finally {
    hud.dispose();
    host.remove();
  }
});

test('Range contains the value on 1,000 seeded items selected in the live bag', () => {
  const { host, store, hud } = mount();
  const rng = createRng(4242);
  const bag = starterInventory(createRng(1));
  try {
    store.setState({ flow: 'playing', settings: { ...DEFAULT_SETTINGS, reducedMotion: true } });
    hud.toggleInventory(true);
    let seen = 0;
    for (let start = 0; start < 1000; start += 40) {
      const items = Array.from({ length: 40 }, (_, offset) => {
        const i = start + offset;
        return generateItem(rng, bag, { tier: (1 + (i % 6)) as Tier, level: 1 + (i % 60) });
      });
      store.setState({ items });
      for (const item of items) {
        const id = `[data-item-id="${item.id}"]`;
        const cell = host.querySelector<HTMLElement>(`.bag ${id}`);
        if (!cell) throw new Error(`Missing bag item ${item.id}`);
        cell.click();
        const pane = host.querySelector(`.ucs-compare-pane${id}`);
        if (!pane) throw new Error(`Missing comparison for ${item.id}`);
        const ranges = pane.querySelectorAll<HTMLElement>('[data-affix-range]');
        expect(ranges).toHaveLength(item.affixes.length);
        for (const [i, affix] of item.affixes.entries()) {
          const range = ranges[i];
          expect(range?.dataset.affixRange).toBe(affix.id);
          expect(range?.parentElement?.firstChild?.textContent).toBe(affixText(affix));
          const bounds = /^ \[(\d+)–(\d+)\]$/.exec(range?.textContent ?? '');
          expect(Number(bounds?.[1])).toBeLessThanOrEqual(affix.value);
          expect(Number(bounds?.[2])).toBeGreaterThanOrEqual(affix.value);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(1000);
  } finally {
    hud.dispose();
    host.remove();
  }
});
