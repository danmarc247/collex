import { beforeEach, expect, test } from 'vitest';
import { createHud, createHudStore } from '../../src/game/hud';
import { stationTitle } from '../../src/game/hud/strings';
import { generateItem, starterInventory } from '../../src/sim/items';
import { createRng } from '../../src/sim/rng';

const store = createHudStore();
const host = document.createElement('div');
const idle = () => {};

beforeEach(() => {
  document.body.append(host);
  const hud = createHud(host, store, {
    flow: idle,
    command: idle,
    openStation: idle,
    toggleInventory: idle,
    uiSound: idle,
    settings: (patch) => store.setState({ settings: { ...store.getState().settings, ...patch } }),
  });
  return () => {
    hud.dispose();
    host.remove();
    store.setState(store.getInitialState(), true);
  };
});

test('Station ids and panel titles', () => {
  for (const [kind, title] of [
    ['merchant', 'QUARTERMASTER-09 // SUPPLY'],
    ['gaffer', 'OPTICS LAB // MODULES'],
    ['supervisor', 'TELEMETRY ARCHIVE // LOGS'],
    ['vending', 'FABRICATOR // SUPPLY CACHE'],
    ['proptable', 'CALIBRATION BENCH // UPGRADES'],
    ['dubbing', 'REFORGE TERMINAL // RECALIBRATION'],
    ['gate', 'TRANSIT GATE // ZONES'],
  ] as const) {
    store.setState({ flow: 'playing', scene: 'hub', depth: 0, openStation: kind });
    expect(host.querySelector('[data-testid=station-panel]')?.textContent).toContain(title);
  }
  expect(stationTitle('exit')).toBe('');
});

test('Cost line for a cue core', () => {
  const rng = createRng(7);
  const item = generateItem(rng, starterInventory(rng), { kind: 'cue', level: 10, tier: 3 });
  store.setState({
    flow: 'playing',
    scene: 'hub',
    openStation: 'supervisor',
    stock: {
      merchant: [],
      gaffer: [],
      supervisor: [{ item, currency: 'redactions', price: 3 }],
      gamblePrice: 60,
      stimPrice: 25,
    },
  });
  const button = host.querySelector('[data-testid=buy-supervisor-0]');
  expect(button?.getAttribute('aria-label')).toContain('3 Cipher Keys');
});

test('Text size options update the HUD root', async () => {
  store.setState({ flow: 'title', settings: { ...store.getState().settings, uiScale: 1 } });
  await expect.poll(() => host.querySelector('[data-testid=title-settings]')).toBeTruthy();
  host.querySelector<HTMLButtonElement>('[data-testid=title-settings]')?.click();
  const size = host.querySelector<HTMLInputElement>('[data-testid=set-hudScale]');
  if (!size) throw Error('Missing size slider');
  expect([size.min, size.max, size.step]).toEqual(['0.85', '1.3', '0.05']);
  for (const value of [0.85, 1, 1.15, 1.3]) {
    size.value = String(value);
    size.dispatchEvent(new Event('input'));
    expect(host.querySelector<HTMLElement>('.hud')?.style.getPropertyValue('--hud-scale')).toBe(
      String(value),
    );
  }
});
