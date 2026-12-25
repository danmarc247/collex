import { expect, test, vi } from 'vitest';
import { reviews } from '../../src/game/contracts/reviews';
import {
  createCharacterInSlot,
  createEmptyRoster,
  DEFAULT_CHASSIS_PROFILE,
  loadRoster,
  ROSTER_STORAGE_KEY,
  saveRoster,
} from '../../src/game/contracts/rosterStorage';
import { quickStart } from '../../src/game/hud/debug/quickStart';
import { initialHudState } from '../../src/game/hud/initialState';
import { createTitle } from '../../src/game/hud/menus/title';
import type { HudIntents } from '../../src/game/hud/state';
import { createUi } from '../../src/game/hud/ui';

test('title overwrites only the first slot and starts once', async () => {
  const old = localStorage.getItem(ROSTER_STORAGE_KEY);
  const before = saveRoster(
    createCharacterInSlot(
      createCharacterInSlot(createEmptyRoster(), 0, {
        callsign: 'OLD',
        chassisProfile: 'arc_technician',
        unitLevel: 21,
      }),
      4,
      { callsign: 'KEEP' },
    ),
  );
  const intents = { uiSound: vi.fn(), flow: vi.fn() } as unknown as HudIntents;
  const title = createTitle(createUi(intents), intents, vi.fn());
  document.body.append(title.el);
  title.setOpen(true);
  try {
    const button = title.el.querySelector<HTMLButtonElement>('[data-testid=title-debug]');
    if (!button) throw Error('Missing debug launch');
    expect(button.textContent).toContain('OVERWRITE SLOT 1');
    button.click();
    button.click();
    await vi.waitFor(() => expect(intents.flow).toHaveBeenCalledExactlyOnceWith('start'));
    const after = loadRoster();
    expect(after.activeSlotIndex).toBe(0);
    expect(after.slots.slice(1)).toEqual(before.slots.slice(1));
    expect(after.slots[0]).toMatchObject({
      callsign: 'DEBUG',
      unitLevel: 1,
      fresh: true,
      chassisProfile: DEFAULT_CHASSIS_PROFILE,
    });
  } finally {
    title.dispose();
    title.el.remove();
    if (old === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
    else localStorage.setItem(ROSTER_STORAGE_KEY, old);
  }
});
test('Ways into the game: character slots, and the debug start only outside test mode', () => {
  const url = window.location.href;
  const starts = (testMode: boolean) => {
    const at = new URL(url);
    if (testMode) at.searchParams.set('test', '1');
    else at.searchParams.delete('test');
    window.history.replaceState(null, '', at);
    const intents = { uiSound: vi.fn(), flow: vi.fn() } as unknown as HudIntents;
    const title = createTitle(createUi(intents), intents, vi.fn());
    document.body.append(title.el);
    title.setOpen(true);
    const menu = [...title.el.querySelectorAll('.menu-buttons button')].map((b) => b.textContent ?? '');
    title.dispose();
    title.el.remove();
    return menu;
  };
  try {
    const live = starts(false);
    const inTest = starts(true);
    expect(inTest).toHaveLength(2); // Settings and Credits: neither starts play.
    expect(live.filter((label) => !inTest.includes(label))).toEqual(['DEBUG · OVERWRITE SLOT 1']);
  } finally {
    window.history.replaceState(null, '', url);
  }
});

test('one click per build, campaign destination and review', () => {
  const fire = vi.fn(),
    close = vi.fn();
  const { el } = quickStart(fire, close);
  const builds = el.querySelectorAll<HTMLButtonElement>('button[aria-label]');
  expect(builds.length).toBe(21);
  for (const button of builds) button.click();
  expect(new Set(fire.mock.calls.map(([cmd]) => JSON.stringify(cmd))).size).toBe(21);
  const jumps = el.querySelectorAll<HTMLButtonElement>('[data-destination]');
  expect(jumps.length).toBe(22);
  for (const button of jumps) {
    button.click();
    expect(fire).toHaveBeenLastCalledWith({ type: 'debug_jump', destination: button.dataset.destination });
  }
  expect(close).toHaveBeenCalledTimes(22);
  for (const r of reviews) expect(el.querySelector(`a[href*="review=${r.id}"]`)).toBeTruthy();
});

test('quick setup respects remapped action keys and tracks swaps without changing loadouts', () => {
  const { el, update } = quickStart(vi.fn(), vi.fn());
  const s = initialHudState();
  s.settings = { ...s.settings, bindings: { ...s.settings.bindings, skill1: ['KeyG'] } };
  const slots = [{ skillId: 'cryo_vent' as const }, { skillId: 'arc_discharge' as const }];
  s.skills = { slots };
  update(s);
  expect(el.textContent).toContain('G · CRYO VENT');
  slots.reverse();
  update(s);
  expect(el.textContent).toContain('G · ARC DISCHARGE');
});
