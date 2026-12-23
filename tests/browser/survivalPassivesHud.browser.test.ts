/** The survival passive strip on the real HUD and its real CSS, fed with states the simulation produced. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { applySurvivalIncomingDamage } from '../../src/sim/systems/survivalPassives';
import { createPassiveSkillsState } from '../../src/sim/systems/survivalPassives/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

const chip = (id: string, part = ''): HTMLElement => {
  const el = host.querySelector<HTMLElement>(`[data-testid="passive-chip-${id}${part}"]`);
  if (!el) throw new Error(`missing chip ${id}${part}`);
  return el;
};
const drawn = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
const show = (passives: HudState['passives']): void =>
  store.setState({ flow: 'playing', scene: 'tenement', passives: structuredClone(passives) });

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  store.setState({ settings: { ...initialHudState().settings, reducedMotion: true } });
  const noop = () => {};
  const intents = new Proxy({} as HudIntents, { get: () => noop });
  hud = createHud(host, store, intents);
});

afterEach(() => {
  hud.dispose();
  host.remove();
});

test('each hit on Reactive Carapace raises the drawn stack count', () => {
  const state = createPassiveSkillsState({ reactive_carapace: true });
  const hit = { rawDamage: 10, hp: 100, maxHp: 100, baseArmor: 0 };
  show(state);
  expect(drawn(chip('reactive_carapace', '-detail'))).toBe(false);
  for (const count of [1, 2]) {
    applySurvivalIncomingDamage(state, hit);
    show(state);
    expect(chip('reactive_carapace', '-detail').textContent).toBe(`×${count}`);
    expect(drawn(chip('reactive_carapace', '-detail'))).toBe(true);
  }
});

test('a survived killing hit shows the shield and a cooldown that counts down', () => {
  const state = createPassiveSkillsState({ emergency_capacitor: true });
  applySurvivalIncomingDamage(state, { rawDamage: 500, hp: 40, maxHp: 100, baseArmor: 0 });
  show(state);
  expect(chip('emergency_capacitor', '-detail').textContent).toMatch(/^SHD \d+/);
  const cooldown = chip('emergency_capacitor', '-cooldown');
  expect(drawn(cooldown)).toBe(true);
  const seconds = () => Number.parseFloat((cooldown.textContent ?? '').replace('CD ', ''));
  expect(seconds()).toBe(45);
  state.cooldowns.emergency_capacitor = 600;
  show(state);
  expect(seconds()).toBe(10);
  state.cooldowns.emergency_capacitor = 0;
  show(state);
  expect(drawn(cooldown)).toBe(false);
});
