/** Panels follow the skin and keep the serif title (spec ui-color-roles). */
import { afterEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import '../../src/game/base.css';
import { applyUiSkin, DEFAULT_UI_SKIN } from '../../src/game/contracts/skinRegistry';
import type { HudState } from '../../src/game/hud/state';
import { createCalibrationBenchPanel } from '../../src/game/hud/stations/calibrationBench';

let host: HTMLElement | undefined;
let hud: Hud | undefined;
afterEach(() => {
  hud?.dispose();
  host?.remove();
  hud = undefined;
  applyUiSkin(DEFAULT_UI_SKIN);
});

function open(state: Partial<HudState>) {
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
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
  const settings = { ...base.settings, reducedMotion: true };
  const show = (uiSkin: string) =>
    store.setState({ ...base, scene: 'hub', flow: 'playing', ...state, settings: { ...settings, uiSkin } });
  return { root: host, show };
}

function visible(root: HTMLElement, selector: string): HTMLElement {
  const el = [...root.querySelectorAll<HTMLElement>(selector)].find((node) => node.checkVisibility());
  if (!el) throw Error(`${selector} is not visible`);
  return el;
}

/** Text and line colours on screen inside an element. */
function colorsIn(el: HTMLElement): Set<string> {
  const found = new Set<string>();
  for (const node of [el, ...el.querySelectorAll<HTMLElement>('*')]) {
    if (!node.checkVisibility()) continue;
    const style = getComputedStyle(node);
    if (node.textContent) found.add(style.color);
    if (style.borderTopWidth !== '0px') found.add(style.borderTopColor);
  }
  return found;
}

const NOIR_LINE = 'rgb(58, 61, 69)';
const NOIR_MUTED = 'rgb(140, 140, 148)';
const NOIR_CYAN = 'rgb(24, 224, 208)';

test.each([
  ['merchant', '.dlg-station', { openStation: 'merchant' }],
  ['pause', '.dlg-small:not(.dlg-dead)', { flow: 'paused' }],
] as [string, string, Partial<HudState>][])('%s takes the colours of the skin', (_, selector, state) => {
  const { root, show } = open(state);
  show('industrial-noir');
  const noir = colorsIn(visible(root, selector));
  expect(noir.has(NOIR_LINE)).toBe(true);
  show('high-contrast-telemetry');
  const high = colorsIn(visible(root, selector));
  for (const old of [NOIR_LINE, NOIR_MUTED, NOIR_CYAN]) expect(high.has(old), old).toBe(false);
});

test('the calibration bench takes the colours of the skin', () => {
  host = document.createElement('div');
  document.body.append(host);
  const panel = createCalibrationBenchPanel({ root: host, visible: true });
  panel.update({ activeProfileId: 'vanguard_breacher', unitLevel: 8, scrip: 200 });
  applyUiSkin('industrial-noir');
  expect(colorsIn(panel.el).has(NOIR_LINE)).toBe(true);
  applyUiSkin('high-contrast-telemetry');
  const high = colorsIn(panel.el);
  for (const old of [NOIR_LINE, NOIR_MUTED, NOIR_CYAN]) expect(high.has(old), old).toBe(false);
  panel.dispose();
});

test.each(['industrial-noir', 'high-contrast-telemetry'])('%s keeps the serif title', async (skin) => {
  const { root, show } = open({ flow: 'title' });
  show(skin);
  await expect.poll(() => root.querySelector('.dlg-title-screen .logo')?.checkVisibility()).toBe(true);
  expect(getComputedStyle(visible(root, '.dlg-title-screen .logo')).fontFamily).toContain('Bodoni Moda');
});
