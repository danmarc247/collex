/** Dialog boxes, padding and buttons grow with their text at every window size (spec ui-size-scale). */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import '../../src/game/base.css';
import type { HudState } from '../../src/game/hud/state';

let host: HTMLElement | undefined;
let hud: Hud | undefined;
const close = () => {
  hud?.dispose();
  host?.remove();
  hud = undefined;
};
afterEach(close);

interface Case {
  name: string;
  selector: string;
  state?: Partial<HudState>;
  click?: string;
}
const line = 'Caustic condensate down there eats untreated rubber seals inside twenty minutes.';
const conversation = {
  lines: [1, 2].map(() => ({ speaker: 'Pell Hargreave', line })),
  choices: ['Ask', 'Trade', 'Acknowledge'].map((text, index) => ({ index, text })),
} as never;
const CASES: Case[] = [
  { name: 'title', selector: '.dlg-title-screen', state: { flow: 'title' } },
  { name: 'pause', selector: '.dlg-small:not(.dlg-dead)', state: { flow: 'paused' } },
  {
    name: 'settings',
    selector: '.dlg-settings',
    state: { flow: 'paused' },
    click: '[data-testid=pause-settings]',
  },
  { name: 'death', selector: '.dlg-dead', state: { flow: 'dead' } },
  { name: 'skills', selector: '.slc-dialog', click: '[data-testid=hotbar-skills-btn]' },
  { name: 'merchant', selector: '.dlg-station', state: { openStation: 'merchant', scene: 'hub' } },
  { name: 'gate', selector: '.dlg-station', state: { openStation: 'gate', scene: 'hub' } },
  { name: 'conversation', selector: '.story-dlg', state: { scene: 'hub', conversation } },
];

async function open({ name, selector, state, click }: Case) {
  close();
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
  store.setState({
    ...base,
    settings: { ...base.settings, reducedMotion: true },
    flow: 'playing',
    scene: 'tenement',
    ...state,
  });
  await document.fonts.ready;
  if (click) host.querySelector<HTMLElement>(click)?.click();
  const root = host;
  const find = () => [...root.querySelectorAll<HTMLElement>(selector)].find((el) => el.checkVisibility());
  await expect.poll(() => find()?.getBoundingClientRect().width ?? 0, { message: name }).toBeGreaterThan(0);
  return find() as HTMLElement;
}

const px = (el: Element, property: string) =>
  Number.parseFloat(getComputedStyle(el).getPropertyValue(property));
/** Computed length of a token, measured on a probe inside the HUD. */
function token(name: string) {
  const probe = document.createElement('i');
  probe.style.cssText = `position:absolute;box-sizing:content-box;width:var(${name})`;
  host?.querySelector('.hud')?.append(probe);
  const width = px(probe, 'width');
  probe.remove();
  return width;
}

const SIZES = [
  [640, 360],
  [1280, 720],
  [1920, 1080],
  [3840, 2160],
] as const;

test('tokens follow the interface scale and text stops at 12px', async () => {
  const measure = async (width: number, height: number) => {
    await page.viewport(width, height);
    await open(CASES[1] as Case);
    return [token('--sp-md'), token('--fs-xs')];
  };
  expect((await measure(1280, 720))[0]).toBeCloseTo(12, 1);
  expect((await measure(3840, 2160))[0]).toBeCloseTo(22.8, 1);
  expect((await measure(640, 360))[1]).toBe(12);
});

test.each(SIZES)(
  '%ix%i: dialogs stay inside the window with buttons of full height',
  async (width, height) => {
    await page.viewport(width, height);
    for (const item of CASES) {
      const el = await open(item);
      const box = el.getBoundingClientRect();
      expect.soft(box.left, `${item.name} left`).toBeGreaterThanOrEqual(0);
      expect.soft(box.top, `${item.name} top`).toBeGreaterThanOrEqual(0);
      expect.soft(box.right, `${item.name} right`).toBeLessThanOrEqual(width);
      expect.soft(box.bottom, `${item.name} bottom`).toBeLessThanOrEqual(height);
      for (const part of [el, ...el.querySelectorAll('.dlg-body, .slc-pool-pane, .slc-inspector-pane')])
        expect
          .soft(part.scrollWidth, `${item.name} ${part.className}`)
          .toBeLessThanOrEqual(part.clientWidth + 1);
      const least = token('--ctl-sm') - 0.5;
      for (const button of el.querySelectorAll('button'))
        if (button.checkVisibility())
          expect
            .soft(button.getBoundingClientRect().height, `${item.name}: ${button.textContent}`)
            .toBeGreaterThanOrEqual(least);
      const shots = import.meta.env.VITE_UI_SHOTS;
      if (shots) await page.screenshot({ path: `${shots}/${item.name}-${width}.png` });
    }
  },
);

test('a line of text holds the same number of characters from 720p to 4K', async () => {
  const ratios = new Map<string, number[]>();
  for (const [width, height] of SIZES.slice(1)) {
    await page.viewport(width, height);
    for (const item of CASES) {
      const el = await open(item);
      const ratio = el.getBoundingClientRect().width / px(el, 'font-size');
      ratios.set(item.name, [...(ratios.get(item.name) ?? []), ratio]);
    }
  }
  for (const [name, [base = 0, ...larger]] of ratios)
    for (const ratio of larger) expect.soft(Math.abs(ratio / base - 1), name).toBeLessThanOrEqual(0.05);
});
