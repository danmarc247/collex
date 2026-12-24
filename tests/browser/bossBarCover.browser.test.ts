/** openspec: hits-and-bosses-stay-visible, requirement "The boss bar gives way to the boss". */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { type BossHudState, UNNAMED_BOSS_ID, UNNAMED_BOSS_NAME } from '../../src/game/hud/bossHudState';
import type { ScreenBox } from '../../src/game/hud/screenBox';
import type { HudIntents, HudState } from '../../src/game/hud/state';

const BOSS: BossHudState = {
  id: UNNAMED_BOSS_ID,
  name: UNNAMED_BOSS_NAME,
  level: 7,
  active: true,
  defeated: false,
  hp: 1430,
  maxHp: 2400,
  phase: 2,
  status: 'active',
  staggerGauge: 62,
  staggered: false,
  enraged: false,
};
let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

const frames = async (n: number): Promise<void> => {
  for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
};
const bar = () => host.querySelector('.boss-hud') as HTMLElement;
const through = () => bar().classList.contains('is-see-through');

beforeEach(async () => {
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;background:#fff';
  document.body.append(host);
  store = createHudStore();
  const none = () => {};
  const intents: HudIntents = {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  };
  hud = createHud(host, store, intents);
  store.setState({ flow: 'playing', boss: BOSS, bossBox: null });
  await frames(4);
});
afterEach(() => {
  vi.restoreAllMocks();
  hud.dispose();
  host.remove();
});

/** A boss of 120 x 200 px whose head is `below` px under the lower edge of the bar. */
function boss(below: number): ScreenBox {
  const r = bar().getBoundingClientRect();
  const x = (r.left + r.right) / 2;
  return { left: x - 60, right: x + 60, top: r.bottom + below, bottom: r.bottom + below + 200 };
}

test('Boss behind the bar: see-through while it is there, solid afterwards, with a soft change', async () => {
  const [behind, close, away] = [boss(-20), boss(8), boss(40)];
  expect(through()).toBe(false);
  store.setState({ bossBox: close });
  expect(through(), 'near the bar').toBe(false);
  store.setState({ bossBox: behind });
  expect(through(), 'behind the bar').toBe(true);
  expect(getComputedStyle(bar()).transitionDuration).toContain('0.2s');
  store.setState({ bossBox: close });
  expect(through(), 'on the edge it does not flicker').toBe(true);
  store.setState({ bossBox: away });
  expect(through(), 'gone').toBe(false);
  store.setState({ bossBox: behind });
  store.setState({ bossBox: null });
  expect(through(), 'dead').toBe(false);
});

test('with reduced motion the bar changes at once', async () => {
  store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
  await frames(2);
  expect(getComputedStyle(bar()).transitionDuration).toBe('0s');
});

/** Any CSS colour as red, green, blue, opacity from 0 to 1. */
function rgba(css: string): number[] {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].map((v) => v / 255);
}
const over = (top: number[], under: number[]): number[] => {
  const a = top[3] ?? 0;
  return [0, 1, 2].map((i) => (top[i] ?? 0) * a + (under[i] ?? 0) * (1 - a));
};
function luminance(c: number[]): number {
  const [r = 0, g = 0, b = 0] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('Readable over white: each text keeps 4.5 to 1', async () => {
  store.setState({
    settings: { ...store.getState().settings, reducedMotion: true },
    bossBox: boss(-20),
  });
  await frames(2);
  expect(through()).toBe(true);
  expect(rgba(getComputedStyle(bar()).backgroundColor)[3], 'the boss shows').toBeLessThan(0.7);
  let texts = 0;
  for (const el of bar().querySelectorAll<HTMLElement>('*')) {
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!own || !el.checkVisibility()) continue;
    let ground = [1, 1, 1];
    const line: HTMLElement[] = [];
    for (let e: HTMLElement | null = el; e; e = e === bar() ? null : e.parentElement) line.unshift(e);
    for (const e of line) ground = over(rgba(getComputedStyle(e).backgroundColor), ground);
    const ink = luminance(over(rgba(getComputedStyle(el).color), ground));
    const paper = luminance(ground);
    const contrast = (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
    expect(contrast, `"${el.textContent}"`).toBeGreaterThanOrEqual(4.5);
    texts++;
  }
  expect(texts).toBeGreaterThan(3);
});

test('No layout reads: the bar is not measured while only the boss moves', async () => {
  const [behind, away] = [boss(-20), boss(40)];
  await frames(2);
  const measured = vi.spyOn(bar(), 'getBoundingClientRect');
  for (let i = 0; i < 100; i++) {
    store.setState({ bossBox: { ...(i % 2 ? behind : away) } });
    if (i % 10 === 0) await frames(1);
  }
  expect(through()).toBe(true);
  expect(measured).not.toHaveBeenCalled();
});
