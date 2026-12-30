/** Menus answer with short, calm movement (spec menu-motion), in the real HUD with motion switched on. */
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import type { Item } from '../../src/sim/items/types';
import { makeItem } from './characterItem';

/** The range the spec gives every movement of a menu. */
const SHORTEST = 120;
const LONGEST = 280;

const worn = makeItem(1, { name: 'Worn Hammer', stats: { damage: 12 } });
const bag = [
  makeItem(2, { name: 'Dull Hammer', stats: { damage: 14 }, tier: 2 }),
  makeItem(3, { name: 'Sharp Hammer', stats: { damage: 48 }, tier: 5 }),
];

let host: HTMLElement;
let store: ReturnType<typeof createHudStore>;
let hud: Hud;

const frame = () => new Promise((done) => requestAnimationFrame(done));
const q = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const el = host.querySelector<T>(selector);
  if (!el) throw new Error(`missing ${selector}`);
  return el;
};
const id = (testid: string) => q<HTMLButtonElement>(`[data-testid="${testid}"]`);

const settings = (patch: Partial<HudState['settings']>) =>
  store.setState({ settings: { ...store.getState().settings, ...patch } });

/** Movements that end; the one quiet idle mark of a panel is looked at on its own. */
const moving = (root: Element) =>
  root
    .getAnimations({ subtree: true })
    .filter((a) => a.playState !== 'finished' && a.effect?.getComputedTiming().iterations !== Infinity);
const idle = (root: Element) =>
  root.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().iterations === Infinity);
const finish = async (root: Element) => {
  for (const a of moving(root)) a.finish();
  for (const t of gsap.globalTimeline.getChildren(true, true, false)) t.progress(1);
  await frame();
  await frame();
};
/** Marks that only exist while something moves. */
const leftovers = () => host.querySelectorAll('.mm-mark, .mm-ghost, .mm-tint').length;

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const intents: HudIntents = {
    command(c) {
      const s = store.getState();
      if (c.type !== 'equip') return;
      const item = s.items.find((i) => i.id === c.itemId);
      if (!item) return;
      const old = s.equipped.weapon;
      const items = s.items.flatMap((i): Item[] => (i === item ? (old ? [old] : []) : [i]));
      store.setState({ items, equipped: { ...s.equipped, weapon: item } });
    },
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings,
    uiSound: () => {},
  };
  hud = createHud(host, store, intents);
  store.setState({
    flow: 'playing',
    scene: 'hub',
    items: bag,
    equipped: { ...store.getState().equipped, weapon: worn },
  });
  await vi.dynamicImportSettled();
  for (const kind of [hud.toggleSkillLoadout, hud.toggleWorldAtlas, hud.toggleStash]) {
    kind(true);
    await vi.dynamicImportSettled();
    kind(false);
  }
  await finish(host);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const MENUS: readonly (readonly [name: string, root: string, open: () => void, close: () => void])[] = [
  [
    'pause',
    '.dlg-pause',
    () => store.setState({ flow: 'paused' }),
    () => store.setState({ flow: 'playing' }),
  ],
  ['inventory', '.dlg-inventory', () => hud.toggleInventory(true), () => hud.toggleInventory(false)],
  ['skills', '.slc-dialog', () => hud.toggleSkillLoadout(true), () => hud.toggleSkillLoadout(false)],
  ['map', '.minimap-overlay', () => hud.toggleTacticalMap(true), () => hud.toggleTacticalMap(false)],
  ['atlas', '.dlg-world-map', () => hud.toggleWorldAtlas(true), () => hud.toggleWorldAtlas(false)],
  ['stash', '.stash-panel', () => hud.toggleStash(true), () => hud.toggleStash(false)],
  [
    'station',
    '.dlg-station',
    () => store.setState({ openStation: 'merchant' }),
    () => store.setState({ openStation: null }),
  ],
];

describe('Menus answer with movement', () => {
  test.each(MENUS)(
    '%s opens and closes in 120 to 280 ms and is usable from the first frame',
    async (_n, root, open, close) => {
      const check = (what: string) => {
        const all = moving(q(root));
        expect(all.length, what).toBeGreaterThan(0);
        for (const a of all) {
          const t = a.effect?.getComputedTiming();
          expect(Number(t?.duration), what).toBeGreaterThanOrEqual(SHORTEST);
          expect(Number(t?.endTime), what).toBeLessThanOrEqual(LONGEST);
        }
      };
      open();
      expect(q(root).checkVisibility()).toBe(true);
      expect(getComputedStyle(q(root)).pointerEvents).not.toBe('none');
      check('opening');
      await finish(host);
      expect(moving(q(root))).toEqual([]);
      close();
      expect(getComputedStyle(q(root)).pointerEvents).toBe('none');
      check('closing');
      await finish(host);
      await expect.poll(() => q(root).checkVisibility()).toBe(false);
      expect(leftovers()).toBe(0);
    },
  );

  test('a panel comes from the edge it belongs to: a station from the right, the bag from the dock below', () => {
    const start = (root: string) => {
      const a = q(root)
        .getAnimations()
        .find((one) => one instanceof CSSAnimation);
      a?.pause();
      if (a) a.currentTime = 0;
      return getComputedStyle(q(root)).translate;
    };
    store.setState({ openStation: 'merchant' });
    expect(Number.parseFloat(start('.dlg-station'))).toBeGreaterThan(0);
    store.setState({ openStation: null });
    hud.toggleInventory(true);
    const [x, y] = start('.dlg-inventory').split(' ').map(Number.parseFloat);
    expect(x).toBe(0);
    expect(y).toBeGreaterThan(0);
  });

  test('only position, size and opacity on the compositor move, so no frame needs a layout', async () => {
    const seen = new Set<string>();
    const note = () => {
      for (const a of [...moving(host), ...idle(host)]) {
        // The colour change of a hovered button is a paint and as old as the button.
        if (a instanceof CSSTransition && /color|^background|^display$/.test(a.transitionProperty)) continue;
        for (const step of (a.effect as KeyframeEffect).getKeyframes())
          for (const [name, value] of Object.entries(step))
            if (!['offset', 'computedOffset', 'easing', 'composite'].includes(name) && value !== undefined)
              seen.add(name);
      }
    };
    for (const [, , open, close] of MENUS) {
      open();
      note();
      await finish(host);
      close();
      note();
      await finish(host);
    }
    hud.toggleInventory(true);
    q('.bag [data-item-id="2"]').click();
    await finish(host);
    q('.bag [data-item-id="3"]').click();
    note();
    expect(
      [...seen].sort().filter((name) => !['opacity', 'scale', 'transform', 'translate'].includes(name)),
    ).toEqual([]);
    expect(seen.has('translate')).toBe(true);
  });

  // Scenario: Selecting another item
  test('another item in the bag: its values count, its card cross-fades, the rest of the panel stands still', async () => {
    hud.toggleInventory(true);
    q('.bag [data-item-id="2"]').click();
    await finish(host);
    const value = () => Number.parseFloat(q('[data-cmp-value=hit] .ucs-cmp-after').textContent ?? '');
    const before = value();
    const wornCard = q('.ucs-compare-pane[data-item-id="1"]');

    q('.bag [data-item-id="3"]').click();
    expect(value()).toBe(before);
    expect(q('.ucs-compare-pane[data-item-id="1"]')).toBe(wornCard);
    expect(host.querySelectorAll('.mm-ghost')).toHaveLength(1);
    // The old card fades under the sticky buttons, which stay readable and clickable.
    const equip = q('[data-key="insp:equip"]').getBoundingClientRect();
    const top = document.elementsFromPoint(equip.left + equip.width / 2, equip.top + equip.height / 2)[0];
    expect(q('[data-key="insp:equip"]').contains(top ?? null)).toBe(true);
    const ghost = q('.mm-ghost');
    expect(ghost.compareDocumentPosition(q('.item-actions')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const still =
      '.inv-col-character, .ucs-doll, .inv-tabs, .ucs-col-head, .bag, .item-actions, .ucs-currency-footer';
    for (const part of host.querySelectorAll('.dlg-inventory')) {
      for (const a of moving(part)) {
        const target = (a.effect as KeyframeEffect).target as Element;
        if (a instanceof CSSTransition) continue;
        expect(target.closest(still), target.className).toBeNull();
      }
    }
    await expect.poll(value).toBeGreaterThan(before);
    await finish(host);
    const settled = value();
    await frame();
    expect(value()).toBe(settled);
    expect(leftovers()).toBe(0);
  });

  test('the selection mark travels from the old item to the new one and the state is right at once', async () => {
    hud.toggleInventory(true);
    q('.bag [data-item-id="2"]').click();
    await finish(host);
    q('.bag [data-item-id="3"]').click();
    expect([...host.querySelectorAll('.bag [aria-current=true]')]).toEqual([q('.bag [data-item-id="3"]')]);
    const mark = q('.mm-mark');
    const [a] = mark.getAnimations();
    if (!a) throw new Error('the mark stands still');
    a.pause();
    a.currentTime = 0;
    const left = () => mark.getBoundingClientRect().left;
    expect(left()).toBeCloseTo(q('.bag [data-item-id="2"]').getBoundingClientRect().left, 0);
    a.currentTime = Number(a.effect?.getComputedTiming().endTime) - 0.01;
    expect(left()).toBeCloseTo(q('.bag [data-item-id="3"]').getBoundingClientRect().left, 0);
  });

  test('changing a tab moves the new content a little and keeps the focus on the tab', async () => {
    store.setState({ flow: 'paused' });
    id('pause-settings').click();
    await finish(host);
    id('options-tab-display').focus();
    id('options-tab-display').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    expect(document.activeElement).toBe(id('options-tab-gameplay'));
    expect(moving(id('options-panel-gameplay')).length).toBeGreaterThan(0);
    expect(host.querySelectorAll('.mm-mark')).toHaveLength(1);
    // Another tab has another height, so the centred panel moves: the mark still starts on the old tab.
    const [run] = q('.mm-mark').getAnimations();
    run?.pause();
    if (run) run.currentTime = 0;
    const old = id('options-tab-display').getBoundingClientRect();
    expect(q('.mm-mark').getBoundingClientRect().top).toBeCloseTo(old.top, 0);
    await finish(host);
    expect(document.activeElement).toBe(id('options-tab-gameplay'));
    expect(leftovers()).toBe(0);

    store.setState({ flow: 'playing' });
    hud.toggleStash(true);
    await finish(host);
    id('stash-tab-1').click();
    expect(moving(id('stash-grid')).length).toBeGreaterThan(0);
  });

  test('equipping counts the numbers of the sheet and tints the new piece once', async () => {
    hud.toggleInventory(true);
    q('.bag [data-item-id="3"]').click();
    await finish(host);
    const hit = () => Number.parseFloat(id('ucs-stat-hit').textContent ?? '');
    const before = hit();
    q('[data-key="insp:equip"]').click();
    expect(q('.ucs-doll [data-slot=weapon]').classList.contains('mm-tint')).toBe(true);
    await expect.poll(hit).toBeGreaterThan(before);
    await finish(host);
    expect(leftovers()).toBe(0);
  });

  test('Reduce flashing keeps the counting and drops the tint', async () => {
    settings({ reduceFlashing: true });
    hud.toggleInventory(true);
    q('.bag [data-item-id="3"]').click();
    await finish(host);
    q('[data-key="insp:equip"]').click();
    expect(host.querySelectorAll('.mm-tint')).toHaveLength(0);
  });

  // Scenario: Quick keys
  test('one panel closed and another opened within 100 ms: the second is usable at once, nothing of the first remains', async () => {
    hud.toggleInventory(true);
    q('.bag [data-item-id="2"]').click();
    q('.bag [data-item-id="3"]').click();
    const first = q('.dlg-inventory');
    hud.toggleInventory(false);
    hud.toggleSkillLoadout(true);
    expect(first.checkVisibility()).toBe(false);
    expect(moving(first)).toEqual([]);
    expect(leftovers()).toBe(0);
    const second = q('.slc-dialog');
    expect(second.contains(document.activeElement)).toBe(true);
    const card = second.querySelectorAll<HTMLElement>('.slc-skill-card')[1];
    card?.click();
    expect(second.querySelector('.slc-skill-card[aria-pressed=true]')?.getAttribute('data-skill-id')).toBe(
      card?.dataset.skillId,
    );
    hud.toggleSkillLoadout(false);
    store.setState({ flow: 'paused' });
    expect(second.checkVisibility()).toBe(false);
    expect(q('.dlg-pause').contains(document.activeElement)).toBe(true);
    await finish(host);
    expect(host.querySelectorAll('[role=dialog]:not([hidden])').length).toBeGreaterThan(0);
  });

  test('at most one quiet idle mark lives in a panel, and none in a closed one', async () => {
    for (const [name, root, open, close] of MENUS) {
      open();
      await finish(host);
      const marks = new Set(idle(q(root)).map((a) => (a.effect as KeyframeEffect).target));
      expect(marks.size, name).toBeLessThanOrEqual(1);
      close();
      await finish(host);
      await expect.poll(() => idle(q(root)).length, { message: name }).toBe(0);
    }
  });
});

describe('Calm menus', () => {
  // Scenario: Reduced motion
  test.each(['the setting', 'test mode'])(
    '%s: every menu is complete in its first frame and nothing moves',
    async (how) => {
      const url = location.href;
      if (how === 'test mode') {
        history.replaceState(null, '', '?test=1');
        settings({ hudScale: 1.05 });
      } else settings({ reducedMotion: true });
      try {
        for (const [name, root, open, close] of MENUS) {
          open();
          const panel = q(root);
          const running = panel.getAnimations({ subtree: true }).map((a) => {
            const target = (a.effect as KeyframeEffect).target;
            return `${target?.className} ${a instanceof CSSTransition ? a.transitionProperty : a.id}`;
          });
          expect(running, name).toEqual([]);
          for (const el of [
            panel,
            ...panel.querySelectorAll<HTMLElement>('.dlg-body, .dlg-body > *, button'),
          ]) {
            const s = getComputedStyle(el);
            expect([s.translate, s.scale], `${name} ${el.className}`).toEqual(['none', 'none']);
          }
          expect(getComputedStyle(panel).opacity, name).toBe('1');
          close();
          expect(panel.checkVisibility(), name).toBe(false);
        }
        hud.toggleInventory(true);
        q('.bag [data-item-id="2"]').click();
        const low = q('[data-cmp-value=hit] .ucs-cmp-after').textContent;
        q('.bag [data-item-id="3"]').click();
        const high = q('[data-cmp-value=hit] .ucs-cmp-after').textContent;
        expect(high).not.toBe(low);
        expect(q('.dlg-inventory').getAnimations({ subtree: true })).toEqual([]);
        expect(leftovers()).toBe(0);
        await frame();
        expect(q('[data-cmp-value=hit] .ucs-cmp-after').textContent).toBe(high);
      } finally {
        history.replaceState(null, '', url);
      }
    },
  );
});
