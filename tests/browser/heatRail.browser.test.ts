/** `openspec/changes/sodium-heat-fairness`: the heat meter of the dock says in words how hot the rig is. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import type { Sector2HazardHudState } from '../../src/game/hud/state';

const heat = (thermalMeter: number, more: Partial<Sector2HazardHudState> = {}): Sector2HazardHudState => ({
  zoneId: 'sodium_lightbox',
  thermalMeter,
  overheated: false,
  heatWarning: false,
  heatShieldTier: 0,
  heatShieldCharge: 0,
  heatShieldMaxCharge: 0,
  heatShieldRemainingTicks: 0,
  ferrofluidSurgePhase: 'ebb',
  ferrofluidSurgeLevel: 0,
  speedMultiplier: 1,
  inLandmarkShield: false,
  landmarkShieldPct: 0,
  resonanceIntensity: 0,
  coolantVials: 0,
  cleatPairs: 0,
  cleatSteps: 0,
  ...more,
});

let host: HTMLElement;
let hud: ReturnType<typeof createHud>;
let store: ReturnType<typeof createHudStore>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('the dock names normal heat, the warning and overheating, and nothing on it blinks', () => {
  const look = (sector2: Sector2HazardHudState | null) => {
    store.setState({ flow: 'playing', scene: 'foundry', sector2 });
    const rail = host.querySelector<HTMLElement>('[data-testid=dock-heat]');
    const number = rail?.querySelector<HTMLElement>('.ad-rail-num');
    const fill = rail?.querySelector<HTMLElement>('.ad-rail-thrm');
    if (!rail || !number || !fill) throw Error('no heat meter');
    const parts = [rail, number, fill];
    return {
      shown: rail.checkVisibility(),
      text: number.textContent,
      striped: getComputedStyle(fill).backgroundImage.includes('repeating-linear-gradient'),
      inverted: getComputedStyle(number).backgroundColor !== 'rgba(0, 0, 0, 0)',
      still: parts.every((part) => getComputedStyle(part).animationName === 'none'),
      fits: number.scrollWidth <= number.clientWidth + 1,
    };
  };
  const calm = { shown: true, still: true, fits: true, striped: false, inverted: false };
  expect(look(heat(40))).toEqual({ ...calm, text: '40% THRM' });
  expect(look(heat(75, { heatWarning: true }))).toEqual({ ...calm, text: '75% HEAT HIGH', striped: true });
  expect(look(heat(100, { overheated: true }))).toEqual({
    ...calm,
    text: '100% OVERHEAT',
    striped: true,
    inverted: true,
  });
  expect(look(heat(0)).shown).toBe(false);
  expect(look(null).shown).toBe(false);
});

test.each([
  [1280, 720],
  [1440, 900],
])('at %i x %i the dock counts vials and cleats without covering anything', async (width, height) => {
  await page.viewport(width, height);
  const counts = () => host.querySelector<HTMLElement>('[data-testid=dock-supplies]');
  const show = (sector2: Sector2HazardHudState | null) =>
    store.setState({ flow: 'playing', scene: 'foundry', hp: 1180, hpMax: 1240, sector2 });
  show(heat(100, { overheated: true, coolantVials: 6, cleatPairs: 4, cleatSteps: 1190 }));
  expect(counts()?.checkVisibility()).toBe(true);
  expect(counts()?.textContent).toBe('VIALS 6 · CLEATS 4 · CLEATS ON 20s');
  await document.fonts.ready;
  const rail = host.querySelector<HTMLElement>('.ad-vitals');
  const dock = host.querySelector('.action-dock')?.getBoundingClientRect();
  if (!rail || !dock) throw Error('no dock');
  expect(rail.scrollWidth).toBeLessThanOrEqual(rail.clientWidth);
  expect(dock.left).toBeGreaterThanOrEqual(0);
  expect(dock.right).toBeLessThanOrEqual(width);
  const parts = [...rail.children].filter((part) => part.checkVisibility());
  for (const [i, part] of parts.entries()) {
    expect(getComputedStyle(part).animationName).toBe('none');
    const next = parts[i + 1];
    if (next)
      expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(next.getBoundingClientRect().left);
  }
  // No bar shrinks to nothing.
  for (const track of rail.querySelectorAll('.ad-rail-track'))
    expect(track.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
  show(heat(40, { coolantVials: 1 }));
  expect(counts()?.textContent).toBe('VIALS 1');
  for (const none of [heat(40), heat(0, { zoneId: 'hub_foundry', coolantVials: 6, cleatPairs: 4 }), null]) {
    show(none);
    expect(counts()?.checkVisibility()).toBe(false);
  }
});
