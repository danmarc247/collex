/** openspec: foundry-and-ferrofluid, what the dock says about heat, supplies and the heat shield. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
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
    const number = rail?.querySelector<HTMLElement>('.dock-rail-num');
    const fill = rail?.querySelector<HTMLElement>('.dock-rail-thrm');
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

const text = (id: string) => {
  const el = host.querySelector<HTMLElement>(`[data-testid=${id}]`);
  return el?.checkVisibility() ? el.textContent : null;
};
const show = (sector2: Sector2HazardHudState | null) =>
  store.setState({ flow: 'playing', scene: 'foundry', hp: 1180, hpMax: 1240, sector2 });

test.each([
  [640, 360, 1],
  [640, 360, 1.3],
  [1280, 720, 0.85],
  [1280, 720, 1],
  [1280, 720, 1.3],
  [1440, 900, 1],
  [1440, 900, 1.3],
  [1920, 1080, 1],
  [3840, 2160, 1],
  [3840, 2160, 1.3],
])('at %i x %i and text size %f everything about heat fits into the dock', async (width, height, size) => {
  await page.viewport(width, height);
  store.setState({ settings: { ...initialHudState().settings, hudScale: size, textScale: size } });
  show(
    heat(100, {
      overheated: true,
      coolantVials: 6,
      cleatPairs: 4,
      cleatSteps: 1190,
      heatShieldTier: 3,
      heatShieldCharge: 64.3,
      heatShieldMaxCharge: 65,
      heatShieldRemainingTicks: 7190,
    }),
  );
  await document.fonts.ready;
  expect(text('dock-shield')).toBe('SHIELD 65/65 120s');
  expect(text('dock-supplies')).toBe('VIALS 6 · CLEATS 4 (20s)');
  const rail = host.querySelector<HTMLElement>('.dock-vitals');
  const dock = host.querySelector('.action-dock')?.getBoundingClientRect();
  if (!rail || !dock) throw Error('no dock');
  expect(rail.scrollWidth).toBeLessThanOrEqual(rail.clientWidth);
  expect(dock.left).toBeGreaterThanOrEqual(0);
  expect(dock.right).toBeLessThanOrEqual(width);
  const parts = [...rail.children].filter((part) => part.checkVisibility());
  expect(parts).toHaveLength(6);
  for (const [i, part] of parts.entries()) {
    expect(getComputedStyle(part).animationName).toBe('none');
    const next = parts[i + 1];
    if (next)
      expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(next.getBoundingClientRect().left);
    expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth + 1);
  }
  // The bars stay readable where there is room; in a tiny window the numbers have to do.
  if (width >= 1280)
    for (const track of rail.querySelectorAll('.dock-rail-track'))
      expect(track.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
});

test('the dock counts only what the hero has, and only in a Zone', () => {
  show(heat(40, { coolantVials: 1 }));
  expect(text('dock-supplies')).toBe('VIALS 1');
  show(heat(40, { cleatSteps: 61 }));
  expect(text('dock-supplies')).toBe('CLEATS 0 (2s)');
  const carried = { coolantVials: 6, cleatPairs: 4 };
  for (const none of [heat(40), heat(0, { zoneId: 'hub_foundry', ...carried }), null]) {
    show(none);
    expect(text('dock-supplies')).toBe(null);
  }
});

test('the dock shows the heat shield while it is active, also when its charge is used up', () => {
  const shield = {
    heatShieldTier: 2,
    heatShieldCharge: 12.4,
    heatShieldMaxCharge: 40,
    heatShieldRemainingTicks: 2650,
  } as const;
  show(heat(0, shield));
  expect(text('dock-shield')).toBe('SHIELD 13/40 45s');
  show(heat(0, { ...shield, heatShieldCharge: 0 }));
  expect(text('dock-shield')).toBe('SHIELD 0/40 45s');
  for (const none of [heat(40), heat(0, { ...shield, zoneId: 'hub_foundry' }), null]) {
    show(none);
    expect(text('dock-shield')).toBe(null);
  }
});
