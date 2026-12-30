/** Where the values of K-04 are: below the gear, in sight without scrolling, and in a sensible order for keys and readers. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudIntents } from '../../src/game/hud/state';
import { makeItem } from './characterItem';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};
const VALUES = [
  'ucs-level',
  'ucs-xp-text',
  'ucs-xp-bar',
  'ucs-chassis-profile',
  'ucs-stat-integrity',
  'ucs-stat-stamina',
  'ucs-stat-hit',
  'ucs-stat-armor',
  'detailed-stats-toggle',
];
let host: HTMLElement;
let hud: Hud;
const q = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement;

async function open(w: number, h: number, textScale = 1): Promise<void> {
  await page.viewport(w, h);
  const store = createHudStore();
  const kinds = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
  const equipped = Object.fromEntries(kinds.map((kind, i) => [kind, makeItem(i + 2, { kind, tier: 5 })]));
  store.setState({
    flow: 'playing',
    hp: 1357,
    hpMax: 1357,
    energyMax: 100,
    character: { level: 30, xp: 78, xpNext: 149, weaponClass: 'halberd', hasWeapon: true },
    equipped: { weapon: makeItem(1), ...equipped } as never,
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale, hudScale: textScale },
  });
  hud = createHud(host, store, intents);
  hud.toggleInventory(true);
  await vi.waitFor(() => expect(host.querySelector('.inv-viz')).not.toBeNull(), { timeout: 5000 });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

beforeEach(() => {
  host = document.createElement('div');
  host.id = 'hud';
  document.body.append(host);
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});

// Scenario: Values in sight
test.each([
  [1920, 1080],
  [1366, 768],
])('at %ix%i every value of K-04 is in sight without scrolling', async (w, h) => {
  await open(w, h);
  const left = q('inv-col-character');
  expect(left.scrollHeight).toBeLessThanOrEqual(left.clientHeight + 1);
  const gear = q('inv-col-paperdoll').getBoundingClientRect();
  for (const id of VALUES) {
    const r = q(id).getBoundingClientRect();
    expect.soft(r.height, id).toBeGreaterThan(0);
    expect.soft(r.top, id).toBeGreaterThanOrEqual(gear.top);
    expect.soft(r.bottom, id).toBeLessThanOrEqual(gear.bottom);
    expect.soft(r.right, id).toBeLessThanOrEqual(gear.right);
  }
});

// Scenario: Order for keys and screen readers
test('figure, gear, values and bag follow each other, and the values have a name', async () => {
  await open(1366, 768);
  const order = ['inv-rig-preview', 'inv-col-paperdoll', 'ucs-build', 'inv-col-bag'].map(q);
  order.slice(1).forEach((el, i) => {
    const before = order[i] as HTMLElement;
    const place = before.compareDocumentPosition(el);
    expect(place & Node.DOCUMENT_POSITION_FOLLOWING, el.className).toBeTruthy();
  });
  expect(q('ucs-build').getAttribute('role')).toBe('group');
  expect(q('ucs-build').getAttribute('aria-label')).toBe('Level & Stats');
  const toggle = q('detailed-stats-toggle');
  toggle.focus();
  toggle.click();
  expect(document.activeElement).toBe(toggle);
  expect(q('detailed-stats-drawer').checkVisibility()).toBe(true);
});

// Scenario: Largest size and touch width
test.each([
  [1920, 1080, 1.3],
  [1366, 768, 1.3],
  [820, 1180, 1.3],
  [390, 844, 1],
  [390, 844, 1.3],
])('at %ix%i and size %s every value can be reached and none is cut', async (w, h, textScale) => {
  await open(w, h, textScale);
  const panel = q('inventory-panel');
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
  for (const id of VALUES) {
    const el = q(id);
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    expect.soft(r.top, id).toBeGreaterThanOrEqual(box.top);
    expect.soft(r.bottom, id).toBeLessThanOrEqual(box.bottom + 1);
    expect.soft(r.left, id).toBeGreaterThanOrEqual(box.left);
    expect.soft(r.right, id).toBeLessThanOrEqual(box.right + 1);
    expect.soft(el.scrollWidth, id).toBeLessThanOrEqual(el.clientWidth + 1);
  }
  expect(q('inv-rig-preview').getBoundingClientRect().height).toBeGreaterThan(120);
});
