/** The bench says what a calibration changed, in words and numbers. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { calibrationChanges } from '../../src/game/hud/stations/calibrationResult';
import { createRng } from '../../src/sim/core';
import { generateItem, type Item } from '../../src/sim/items';

let host: HTMLElement;
let hud: Hud;
const store = createHudStore();
const item: Item = {
  ...generateItem(createRng(7), { nextId: 1 }, { kind: 'weapon', tier: 3, level: 10, friction: 0 }),
  calibration: 2,
};
const text = (part: string) =>
  host.querySelector(`[data-testid=calibration-result] .${part}`)?.textContent ?? '';
const shown = () => host.querySelector<HTMLElement>('[data-testid=calibration-result] .shown');

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  store.setState({ flow: 'playing', scene: 'hub', depth: 0, openStation: 'proptable', items: [item] });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('the bench shows the raised stats once, and forgets them when the panel closes', async () => {
  expect(shown()?.hidden).toBe(true);
  const better = { ...item, calibration: 3 };
  store.setState({ items: [better] });
  const [change] = calibrationChanges(better, 2);
  expect(change?.key).toBe('damage');
  expect(change?.to).toBeGreaterThan(change?.from ?? 0);
  await expect.poll(() => shown()?.hidden).toBe(false);
  expect(text('spoken')).toContain(`${item.name} +3`);
  await expect.poll(() => text('shown').replace(/\s/g, '')).toBe(text('spoken').replace(/\s/g, ''));
  const panel = () => host.querySelector<HTMLElement>('[data-testid=station-panel]');
  store.setState({ openStation: null });
  await expect.poll(() => panel()?.checkVisibility()).toBe(false);
  store.setState({ openStation: 'proptable' });
  await expect.poll(() => panel()?.checkVisibility()).toBe(true);
  expect(shown()?.hidden).toBe(true);
});
