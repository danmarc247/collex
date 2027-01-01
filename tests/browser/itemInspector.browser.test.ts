import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { createRng } from '../../src/sim/core';
import { generateItem, starterInventory, type Tier } from '../../src/sim/items';
import { affixText } from '../../src/sim/items/describe';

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

test('the first bag offers equip, then salvage and later sockets after their lessons', () => {
  const { host, store, hud } = mount();
  try {
    const frame = makeItem(9, { tier: 5, sockets: { lens: null, cue: null } });
    store.setState({
      flow: 'playing',
      training: 0,
      onboardingStage: 1,
      items: [makeItem(7)],
      equipped: { ...store.getState().equipped, weapon: frame },
    });
    hud.toggleInventory(true);
    const find = (s: string) => host.querySelector<HTMLElement>(s);
    find('.bag [data-item-id="7"]')?.click();
    expect(find('[data-key="insp:equip"]')).toBeTruthy();
    expect(find('[data-testid=insp-junk]')).toBeNull();
    expect(find('.inspector .tt-roll')).toBeNull();
    store.setState({ training: 1, onboardingStage: 2 });
    expect(find('[data-testid=insp-junk]')).toBeTruthy();
    find('.doll [data-slot=weapon]')?.click();
    expect(find('[data-testid=insp-sockets]')).toBeNull();
    store.setState({ training: 24 });
    expect(find('[data-testid=insp-sockets]')).toBeTruthy();
  } finally {
    hud.dispose();
    host.remove();
  }
});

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
        if (item.tier === 6) {
          expect(ranges).toHaveLength(0);
          expect(pane.querySelectorAll('.tt-roll')).toHaveLength(0);
          for (const affix of item.affixes) expect(pane.textContent).toContain(`${affixText(affix)} FIXED`);
          seen += item.affixes.length;
          continue;
        }
        expect(ranges).toHaveLength(item.affixes.length);
        for (const [i, affix] of item.affixes.entries()) {
          const range = ranges[i];
          expect(range?.dataset.affixRange).toBe(affix.id);
          expect(range?.parentElement?.firstChild?.textContent).toBe(affixText(affix));
          const bounds = /^ \[(\d+)–(\d+)\]$/.exec(range?.textContent ?? '');
          expect(Number(bounds?.[1])).toBeLessThanOrEqual(affix.value);
          expect(Number(bounds?.[2])).toBeGreaterThanOrEqual(affix.value);
          const [low, high] = [Number(bounds?.[1]), Number(bounds?.[2])];
          const share = high > low ? (affix.value - low) / (high - low) : 1;
          const bar = range?.parentElement?.querySelector<HTMLElement>('.tt-roll');
          expect(Number(bar?.style.getPropertyValue('--roll'))).toBeCloseTo(share, 2);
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

test('Roll bar: its filled part is as long as the roll is high, beside the written range', async () => {
  const { host, store, hud } = mount();
  try {
    await page.viewport(1280, 720);
    // At level 1 this affix rolls 2 to 5; a value from an old save without a table entry gets no bar.
    const affix = (id: string, value: number) => ({ id, stat: 'damage' as const, value, paradox: false });
    const items = [
      makeItem(1, { level: 1, affixes: [affix('flat_damage', 2)] }),
      makeItem(2, { level: 1, affixes: [affix('flat_damage', 5), affix('gone', 3)] }),
    ];
    store.setState({ flow: 'playing', settings: { ...DEFAULT_SETTINGS, reducedMotion: true }, items });
    hud.toggleInventory(true);
    const bars = (id: number) => {
      host.querySelector<HTMLElement>(`.bag [data-item-id="${id}"]`)?.click();
      return [...host.querySelectorAll<HTMLElement>(`.ucs-compare-pane[data-item-id="${id}"] .tt-roll`)];
    };
    const filled = (bar?: HTMLElement) =>
      Number.parseFloat(getComputedStyle(bar as HTMLElement, '::before').width) / (bar?.clientWidth ?? 0);
    expect(filled(bars(1)[0])).toBeCloseTo(0, 1);
    expect(bars(2)).toHaveLength(1);
    expect(bars(2)[0]?.clientWidth).toBeGreaterThan(60);
    expect(filled(bars(2)[0])).toBeCloseTo(1, 1);
    expect(bars(2)[0]?.getAttribute('aria-hidden')).toBe('true');
  } finally {
    hud.dispose();
    host.remove();
  }
});

test('Tooltip and No flavour: the chosen item ends with its flavour text, an empty one adds no paragraph', () => {
  const { host, store, hud } = mount();
  try {
    const flavor = 'It was in the last inventory, and now it is in your hand.';
    const items = [makeItem(7, { flavor }), makeItem(8, { flavor: '' })];
    store.setState({ flow: 'playing', items });
    hud.toggleInventory(true);
    const choose = (id: number) => {
      host.querySelector<HTMLElement>(`.bag [data-item-id="${id}"]`)?.click();
      return host.querySelector(`.inspector [data-item-id="${id}"]`);
    };
    expect(choose(7)?.lastElementChild?.className).toBe('tt-flavor');
    expect(choose(7)?.querySelector('p.tt-flavor')?.textContent).toBe(flavor);
    const plain = choose(8);
    expect(plain?.querySelector('.tt-lines')).not.toBeNull();
    expect(plain?.querySelector('.tt-flavor')).toBeNull();
  } finally {
    hud.dispose();
    host.remove();
  }
});

test.each([
  [360, 640],
  [640, 360],
  [1280, 720],
  [1600, 900],
] as const)('inventory portraits and comparison controls stay reachable at %dx%d', async (w, h) => {
  await page.viewport(w, h);
  const { host, hud, store } = mount();
  try {
    store.setState({
      flow: 'playing',
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      items: Array.from({ length: 15 }, (_, i) => makeItem(i + 1, { grantedSkills: ['cryo_vent'] })),
    });
    hud.toggleInventory(true);
    const cell = host.querySelector<HTMLButtonElement>('.ucs-bag [data-item-id="1"]');
    if (!cell) throw Error('missing cell');
    cell.click();
    await document.fonts.ready;
    const image = cell.querySelector('img');
    if (!image) throw Error('missing portrait');
    await image.decode();
    expect(image.naturalWidth).toBe(2560);
    // The portrait shows on its load event, which may come after decode() resolves.
    await expect.poll(() => image.parentElement?.hasAttribute('data-ready')).toBe(true);
    const details = host.querySelector<HTMLDetailsElement>('.ucs-extras');
    expect(details?.open).toBe(false);
    details?.querySelector('summary')?.click();
    expect(details?.textContent).toContain('Cryo-Aerosol Vent');
    for (const selector of ['.ucs-bag', '.ucs-compare-tooltip', '.ucs-sheet', '.ucs-extras', '.ucs-doll']) {
      const panel = host.querySelector<HTMLElement>(selector);
      if (!panel) throw Error(`missing ${selector}`);
      expect(panel.scrollWidth - panel.clientWidth, selector).toBeLessThanOrEqual(1);
    }
    for (const selector of [
      '.ucs-bag [data-item-id="15"]',
      '.ucs-extras summary',
      '.ucs-compare-tooltip .item-actions button',
    ]) {
      const control = host.querySelector<HTMLElement>(selector);
      if (!control) throw Error(`missing ${selector}`);
      control.scrollIntoView({ block: 'center' });
      const b = control.getBoundingClientRect();
      const target = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      expect(control.contains(target), JSON.stringify({ selector, b, target: target?.className })).toBe(true);
    }
  } finally {
    hud.dispose();
    host.remove();
    await page.viewport(1280, 720);
  }
});
