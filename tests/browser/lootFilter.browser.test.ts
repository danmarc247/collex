/** The loot filter editor in Options (spec loot-filter: Editor screen, Match counts in the editor). */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { mergeSettings } from '../../src/game/game/intents/settings';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import type { HudState } from '../../src/game/hud/state';
import { MAX_RULES, presetFilter } from '../../src/game/lootFilter';
import { filterOf, newRule, sampleDrops } from '../../src/game/lootFilterEdit';
import { smallText } from '../shared/smallText';
import '../../src/game/base.css';
import { makeItem } from './characterItem';

let host: HTMLElement;
let hud: Hud;
let store: StoreApi<HudState>;

const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const get = (id: string) => {
  const el = find(id);
  if (!el) throw Error(`Missing ${id}`);
  return el;
};
const saved = () => store.getState().settings.lootFilter;
const count = (rule: number) => get(`loot-count-${rule}`).textContent;

function open(patch: Partial<HudState> = {}, rules = presetFilter('all').rules) {
  const base = initialHudState();
  store.setState({
    ...base,
    settings: { ...base.settings, reducedMotion: true, lootFilter: filterOf(rules) },
    flow: 'paused',
    ...patch,
  });
  get('pause-settings').click();
  get('options-tab-loot').click();
}

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    uiSound: none,
    settings: (patch) => store.setState({ settings: mergeSettings(store.getState().settings, patch) }),
  });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('Reorder by keyboard: the rule moves up and focus stays on its button', async () => {
  open({}, presetFilter('strict').rules);
  const second = saved().rules[1];
  get('loot-up-1').focus();
  await userEvent.keyboard('{Enter}');
  expect(saved().rules[0]).toEqual(second);
  expect(saved().preset).toBe('custom');
  expect(document.activeElement).toBe(get('loot-up-0'));
});

test('Back closes: Escape returns to the pause menu with the rules saved', async () => {
  open();
  get('loot-add').click();
  await userEvent.keyboard('{Escape}');
  expect(get('settings-panel').hidden).toBe(true);
  expect(get('pause-screen').hidden).toBe(false);
  expect(saved().rules).toHaveLength(1);
});

test('Live counts: a rule shows its share of the sample drops and of the bag', () => {
  const items = [makeItem(1, { tier: 1 }), makeItem(2, { tier: 1 }), makeItem(3, { tier: 3 })];
  open({ items });
  get('loot-add').click();
  const level = store.getState().character?.level ?? 1;
  const ones = sampleDrops(level).filter((d) => d.tier === 1).length;
  expect(count(0)).toContain(`${ones} of 100`);
  expect(count(0)).toContain('2 of 3');
  get('loot-tierMax-0').click();
  expect(saved().rules[0]?.conditions.tierMax).toBe(2);
  const twos = sampleDrops(level).filter((d) => d.tier <= 2).length;
  expect(count(0)).toContain(`${twos} of 100`);
  store.setState({ items: items.slice(0, 1) });
  expect(count(0)).toContain('1 of 1');
});

test('every condition and action can be edited, and edits make the preset custom', () => {
  open({}, presetFilter('tier2').rules);
  expect(get('loot-preset-tier2').getAttribute('aria-pressed')).toBe('true');
  get('loot-edit-0').click();
  get('loot-label-0').click();
  get('loot-beam-0').click();
  get('loot-sound-0').click();
  get('loot-tierMin-0').click();
  for (const [field, value] of [
    ['kinds', 'boots'],
    ['weaponClasses', 'rifle'],
    ['bases', 'kevlar_rig'],
    ['affixGroups', 'paradox'],
    ['affixIds', 'flat_damage'],
  ]) {
    get(`loot-${field}-0`).click();
    get(`loot-${field}-${value}`).click();
  }
  expect(saved()).toMatchObject({
    preset: 'custom',
    rules: [
      {
        conditions: {
          tierMin: 1,
          tierMax: 1,
          kinds: ['boots'],
          weaponClasses: ['rifle'],
          bases: ['kevlar_rig'],
          affixGroups: ['paradox'],
          affixIds: ['flat_damage'],
        },
        action: { label: 'full', beam: true, sound: 'alert' },
      },
    ],
  });
  expect(get('loot-preset-status').textContent).toContain('Custom');
  get('loot-on-0').click();
  expect(saved().rules[0]?.enabled).toBe(false);
  get('loot-delete-0').click();
  expect(saved()).toEqual(presetFilter('all'));
  expect(document.activeElement).toBe(get('loot-add'));
});

test('a preset asks before it replaces own rules', () => {
  open({}, [newRule()]);
  get('loot-preset-strict').click();
  expect(saved().preset).toBe('custom');
  get('loot-preset-strict').click();
  expect(saved()).toEqual(presetFilter('strict'));
  get('loot-preset-tier2').click();
  expect(saved()).toEqual(presetFilter('tier2'));
});

test('a full list refuses the next rule', () => {
  open({}, Array.from({ length: MAX_RULES }, newRule));
  get('loot-add').click();
  expect(saved().rules).toHaveLength(MAX_RULES);
});

test('the safety rules stand at the end of the list', () => {
  open();
  expect(get('loot-always').querySelectorAll('li')).toHaveLength(3);
  expect(
    get('loot-rules').compareDocumentPosition(get('loot-always')) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test('a closed Options window does no work when the bag changes', () => {
  open({}, [newRule()]);
  const before = count(0);
  store.setState({ flow: 'playing' });
  store.setState({ items: [makeItem(1, { tier: 1 })] });
  expect(count(0)).toBe(before);
});

test.each([
  [1280, 720],
  [640, 360],
  [3840, 2160],
] as const)('the editor fits %ix%i with readable text and full-height buttons', async (w, h) => {
  await page.viewport(w, h);
  open({ items: [makeItem(1, { tier: 1 })] }, presetFilter('strict').rules);
  get('loot-edit-1').click();
  get('loot-kinds-1').click();
  const panel = get('options-panel-loot');
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
  expect(smallText()).toEqual([]);
  for (const b of panel.querySelectorAll('button'))
    expect.soft(b.getBoundingClientRect().height, b.textContent ?? '').toBeGreaterThanOrEqual(24);
  const box = get('settings-panel').getBoundingClientRect();
  expect(box.bottom).toBeLessThanOrEqual(h);
  expect(box.right).toBeLessThanOrEqual(w);
  const shots: string | undefined = import.meta.env.VITE_SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/loot-filter-${w}x${h}.png` });
});
