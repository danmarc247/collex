/** The level-up line and the marks for unlocks, on the real HUD and its real CSS. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { describeUnlock } from '../../src/game/hudSync/unlockText';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const intents = new Proxy({} as HudIntents, { get: () => () => undefined });

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  store.setState({ ...initialHudState(), flow: 'playing', scene: 'tenement' });
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('in a fight the line shows the new level away from the hero and takes no input', () => {
  store.setState({ levelUp: { id: 1, level: 3, hp: 12, damagePct: 7.4 } });
  const line = find('level-up') as HTMLElement;
  expect(line.textContent).toContain('Level 3');
  expect(line.textContent).toContain('+12 HP · +7.4% damage');
  const box = line.getBoundingClientRect();
  expect(box.height).toBeGreaterThan(0);
  // The hero stands in the middle of the picture; a third of its height around it stays free.
  expect(box.bottom).toBeLessThan(720 / 3);
  expect(document.elementFromPoint(640, 360)?.closest('.level-up')).toBeNull();
  expect(getComputedStyle(line).pointerEvents).toBe('none');
  store.setState({ levelUp: null });
  expect(line.getBoundingClientRect().height).toBe(0);
});

test('two in a row show the newest level in the same line', () => {
  store.setState({ levelUp: { id: 1, level: 3, hp: 12, damagePct: 7.4 } });
  store.setState({ levelUp: { id: 2, level: 4, hp: 12, damagePct: 6.9 } });
  expect(host.querySelectorAll('.level-up')).toHaveLength(1);
  expect(find('level-up')?.textContent).toContain('Level 4');
});

test('an unlock stays marked until the sheet that names it was closed', () => {
  const unlock = describeUnlock('reinforced_bulkhead');
  if (!unlock) throw new Error('unknown unlock');
  store.setState({ newUnlocks: [unlock] });
  const marked = () => host.querySelector('.has-new-unlocks');
  expect(marked()).not.toBeNull();
  hud.toggleInventory();
  const entry = host.querySelector<HTMLElement>('[data-unlock="reinforced_bulkhead"]');
  expect(entry?.textContent).toContain(unlock.name);
  expect(entry?.textContent).toContain(unlock.effect);
  expect(entry?.getBoundingClientRect().height).toBeGreaterThan(0);
  hud.toggleInventory();
  expect(marked()).toBeNull();
  expect(host.querySelector('[data-unlock]')).toBeNull();
});
