/** Scenarios of openspec/specs/hud-widgets and input-bindings on the mounted HUD. */
import { afterEach, expect, test } from 'vitest';
import { resetDebugButtonReveal } from '../../src/game/contracts/debugAccess';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';
import { createLootLabels } from '../../src/game/hudSync/loot';

const cleanups: (() => void)[] = [];
afterEach(() => {
  resetDebugButtonReveal();
  for (const clean of cleanups.splice(0).reverse()) clean();
});

function mount() {
  const root = document.createElement('div');
  document.body.append(root);
  const flows: string[] = [];
  const intents: HudIntents = {
    command: () => {},
    flow: (f) => flows.push(f),
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  const store = createHudStore();
  const hud: Hud = createHud(root, store, intents);
  cleanups.push(() => {
    hud.dispose();
    root.remove();
  });
  store.setState({ flow: 'playing', depth: 0 });
  const shown = (selector: string) => {
    const el = root.querySelector<HTMLElement>(selector);
    return !!el && !el.hidden && !el.closest('[hidden]');
  };
  const press = (key: string) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, cancelable: true }));
  return { root, store, flows, shown, press };
}

/** The labels of items on the ground at these distances from the hero, as the HUD sync hands them on. */
function labelsOf(drops: readonly { id: number; distance: number; tier: number }[]) {
  const labels = createLootLabels(() => ({ x: 400, y: 300, ok: true }), { drop: () => {} });
  const world = {
    drops: drops.map((d) => ({
      id: d.id,
      drop: { item: { name: `Relic ${d.id}`, tier: d.tier } },
      position: { x: d.distance, z: 0 },
    })),
  };
  labels.read(world as never, {} as never, { x: 0, z: 0 }, {} as never, 0);
  return [...labels.labels];
}

test('Relic drop: a tier 4 relic 5 m away has a double border and its name', () => {
  const { root, store } = mount();
  store.setState({ loot: labelsOf([{ id: 1, distance: 5, tier: 4 }]) });
  const label = root.querySelector<HTMLElement>('[data-testid=loot-label]');
  expect(label?.style.borderStyle).toBe('double');
  expect(label?.textContent).toContain('Relic 1');
});

test('Far drop: a drop 20 m away has no label', () => {
  const loot = labelsOf([
    { id: 1, distance: 14, tier: 4 },
    { id: 2, distance: 20, tier: 4 },
  ]);
  expect(loot.map((l) => l.id)).toEqual([1]);
});

test('Option on: at 59.6 frames a second the FPS readout reads 60 fps', () => {
  const { root, store } = mount();
  const fps = () => root.querySelector<HTMLElement>('.fps');
  store.setState({ fps: 59.6 });
  expect(fps()?.hidden).toBe(false);
  expect(fps()?.textContent).toBe('60 fps');
});

// Scenario: Escape order
test('with the world map open over a playing game, Escape closes the map and does not pause', () => {
  const { flows, shown, press } = mount();
  press('KeyN');
  expect(shown('[data-testid=world-map]')).toBe(true);
  press('Escape');
  expect(shown('[data-testid=world-map]')).toBe(false);
  expect(flows).toEqual([]);
});

// Scenario: Reveal and toggle
// Scenario: Autoplay shortcut
test('Debug reveal and test mode: 0×3 reveals debug in live play, never under ?test=1', () => {
  const url = location.href;
  cleanups.push(() => history.replaceState(null, '', url));
  const address = new URL(url);
  for (const testMode of [false, true]) {
    resetDebugButtonReveal();
    if (testMode) address.searchParams.set('test', '1');
    else address.searchParams.delete('test');
    history.replaceState(null, '', address);
    for (const key of ['0', 'F9'] as const) {
      resetDebugButtonReveal();
      const { shown, press } = mount();
      expect(shown('[data-testid=debug-trigger]'), `hidden initially, test=${testMode}`).toBe(false);
      let toggles = 0;
      const toggle = () => {
        toggles++;
      };
      window.addEventListener('collex:autoplay-toggle', toggle);
      press('9');
      expect(toggles).toBe(0);
      // Tab and F9 before reveal never open debug.
      press('Tab');
      press('F9');
      expect(shown('[data-testid=debug-atlas]'), `locked before 0×3, test=${testMode}`).toBe(false);
      // Rapid 0×3 reveals the trigger only outside ?test=1.
      for (let i = 0; i < 3; i++) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', code: 'Digit0', cancelable: true }));
      }
      expect(shown('[data-testid=debug-trigger]'), `after 0×3, test=${testMode}`).toBe(!testMode);
      expect(shown('[data-testid=debug-atlas]'), `0×3 reveals button only, test=${testMode}`).toBe(false);
      press('9');
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit9', key: '9', repeat: true }));
      expect(toggles).toBe(testMode ? 0 : 1);
      window.removeEventListener('collex:autoplay-toggle', toggle);
      // Pressing 0 or F9 after reveal opens the debug view only outside ?test=1.
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key,
          code: key === '0' ? 'Digit0' : key,
          cancelable: true,
        }),
      );
      expect(shown('[data-testid=debug-atlas]'), `${key}, test mode ${testMode}`).toBe(!testMode);
      for (const clean of cleanups.splice(1)) clean();
    }
  }
});

test('balances form a compact strip below the minimap', () => {
  const { root, store } = mount();
  store.setState({ currencies: { scrip: 4321, tape: 52, redactions: 4 } });
  const strip = root.querySelector<HTMLElement>('.zone-tr .currencies');
  const radar = root.querySelector<HTMLElement>('[data-testid=hud-minimap]');
  expect(strip).toBeTruthy();
  expect(radar).toBeTruthy();
  if (!strip || !radar) return;
  expect(strip.getBoundingClientRect().top).toBeGreaterThanOrEqual(radar.getBoundingClientRect().bottom);
  expect(strip.getBoundingClientRect().height).toBeLessThan(42);
  expect(strip.querySelectorAll('.cur')).toHaveLength(3);
});
