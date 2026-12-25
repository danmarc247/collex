/** Computed text size on the seven overlays of play, at 720p and 4K (spec sector1-e2e-signoff). */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import { isOutpostPanel, OVERLAY_KINDS, type OverlayKind } from '../../src/game/hud/overlayMachine';
import type { HudState } from '../../src/game/hud/state';
import { hudViewScale } from '../../src/game/hud/viewportScale';
import '../../src/game/base.css';
import { smallText } from '../shared/smallText';
import { makeItem } from './characterItem';

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;

const click = (id: string) => {
  const el = host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw Error(`Missing ${id}`);
  el.click();
};
const conversation = {
  lines: [{ speaker: 'Pell Hargreave', line: 'Caustic condensate eats untreated seals.' }],
  choices: [{ index: 0, text: 'Acknowledge' }],
} as never;

/** How each overlay opens and the element that shows it is open. */
const OPEN: Partial<Record<OverlayKind, readonly [string, () => unknown]>> = {
  inventory: ['[data-testid=unified-character-sheet]', () => hud.toggleInventory(true)],
  skillLoadout: ['.slc-dialog', () => click('hotbar-skills-btn')],
  station: ['.dlg-station', () => store.setState({ scene: 'hub', openStation: 'merchant' })],
  localMap: ['[data-testid=minimap-overlay]', () => userEvent.keyboard('m')],
  worldMap: ['[data-testid=world-map]', () => userEvent.keyboard('n')],
  settings: [
    '[data-testid=settings-panel]',
    () => {
      store.setState({ flow: 'paused' });
      click('pause-settings');
    },
  ],
  guide: ['[data-testid=guide-dialog]', () => userEvent.keyboard('h')],
  conversation: ['.story-dlg', () => store.setState({ scene: 'hub', conversation })],
};
const OVERLAYS = OVERLAY_KINDS.filter((kind) => kind !== 'debug' && !isOutpostPanel(kind));

/** Fields and generated content hold no text node, so `smallText` passes over them. */
function smallFields(): string[] {
  const size = (el: Element, pseudo?: string) => Number.parseFloat(getComputedStyle(el, pseudo).fontSize);
  const visible = [...host.querySelectorAll('*')].filter((el) =>
    el.checkVisibility({ visibilityProperty: true }),
  );
  return visible.flatMap((el) => [
    ...(el.matches('select, input:not([type=range], [type=checkbox])') && size(el) < 12
      ? [`${el.id} field`]
      : []),
    ...['::before', '::after']
      .filter((p) => /[\p{L}\p{N}]/u.test(getComputedStyle(el, p).content.replace(/^(none|normal)$/, '')))
      .filter((p) => size(el, p) < 12)
      .map((p) => `${el.className}${p}`),
  ]);
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  const base = initialHudState();
  const state: Partial<HudState> = {
    flow: 'playing',
    scene: 'tenement',
    settings: { ...base.settings, reducedMotion: true },
    items: [makeItem(1), makeItem(2, { tier: 5, sockets: { lens: null, cue: null } })],
  };
  store.setState({ ...base, ...state });
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});

test('there are eight overlays and each one is covered', () => {
  expect(OVERLAYS).toHaveLength(8);
  expect(Object.keys(OPEN).sort()).toEqual([...OVERLAYS].sort());
});

const SIZES = [
  [1280, 720],
  [3840, 2160],
] as const;
test.each(SIZES.flatMap(([w, h]) => OVERLAYS.map((kind) => [kind, w, h] as const)))(
  '%s at %ix%i shows no text below 12 px',
  async (kind, w, h) => {
    await page.viewport(w, h);
    await document.fonts.ready;
    // The scale follows a resize one frame later.
    const root = host.querySelector<HTMLElement>('.hud');
    await expect.poll(() => root?.style.getPropertyValue('--hud-scale')).toBe(String(hudViewScale(w, h)));
    const [selector, open] = OPEN[kind] ?? [];
    if (!selector || !open) throw Error(kind);
    await open();
    await expect
      .poll(() => [...host.querySelectorAll(selector)].some((el) => el.checkVisibility()), { message: kind })
      .toBe(true);
    const tabs = kind === 'settings' ? [...host.querySelectorAll<HTMLElement>('.opt-tab')] : [null];
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      tab?.click();
      expect([...smallText(), ...smallFields()], tab?.textContent ?? kind).toEqual([]);
    }
  },
);
