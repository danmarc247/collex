import axe from 'axe-core';
import gsap from 'gsap';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import type { DeathRecapState, HudIntents } from '../../src/game/hud/state';
import { STR } from '../../src/game/hud/strings';

const flow = vi.fn<HudIntents['flow']>();
const intents: HudIntents = {
  command: () => {},
  flow,
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};
const slam: DeathRecapState = {
  sentence: 'Killed by ELITE SLAG BRUTE (THERMAL SLAG): melee hit, 84 damage, 40 % of your health.',
  rows: [
    { name: 'ELITE SLAG BRUTE · melee hit', amount: 84, share: 40 },
    { name: 'BURN from MOLTEN SLAG · ailment', amount: 46, share: 22 },
    { name: 'STEAM VENT · hazard', amount: 21, share: 10 },
  ],
  hint: STR.dead.hints.melee,
};
/** Pictures for a review: set VITE_SHOTS to a folder in the project, seen from this file. */
const shots: string | undefined = import.meta.env.VITE_SHOTS;

let host: HTMLElement;
let hud: ReturnType<typeof createHud>;
let store: ReturnType<typeof createHudStore>;
const address = window.location.href;
beforeEach(() => {
  flow.mockClear();
  // As in the published game: without the debug view, which takes the Tab key.
  history.replaceState(null, '', '?test=1');
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  history.replaceState(null, '', address);
  await page.viewport(1280, 720);
});
const one = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function die(recap: DeathRecapState | null) {
  store.setState({ flow: 'playing' });
  store.setState({ deathRecap: recap });
  store.setState({ flow: 'dead', scene: 'foundry', kills: 212, place: 'SODIUM LIGHTBOX', depth: 2 });
  await expect
    .poll(
      () => {
        const screen = one('dead-screen');
        const button = one('death-respawn');
        const body = screen?.querySelector('.dlg-body');
        return !!(
          screen &&
          body &&
          button &&
          document.activeElement === button &&
          !gsap.getTweensOf([screen, body, button]).length
        );
      },
      { timeout: 5000 },
    )
    .toBe(true);
  await document.fonts.ready;
}

test.each([
  [1280, 720],
  [640, 360],
])('Recap visible above the run counters, and reachable at %i x %i', async (w, h) => {
  await page.viewport(w, h);
  await die(slam);
  if (shots) await page.screenshot({ path: `${shots}/death-${w}.png` });
  const recap = one('death-recap');
  expect(recap?.textContent).toContain('ELITE SLAG BRUTE');
  expect(recap?.textContent).toContain('84 · 40 %');
  expect(recap?.textContent).toContain('Dodge');
  const stats = one('death-stats');
  if (!recap || !stats) throw new Error('no death screen');
  expect(recap.getBoundingClientRect().bottom).toBeLessThanOrEqual(stats.getBoundingClientRect().top);
  expect(recap.scrollWidth).toBeLessThanOrEqual(recap.clientWidth);
  // Way on in a small window: the button is in sight without scrolling, only the text above it moves.
  const button = one('death-respawn');
  const text = one('dead-screen')?.querySelector<HTMLElement>('.dlg-body');
  if (!button || !text) throw new Error('no button');
  for (const top of [0, text.scrollHeight]) {
    text.scrollTop = top;
    const b = button.getBoundingClientRect();
    expect(b.bottom).toBeLessThanOrEqual(h);
    expect(b.top).toBeGreaterThanOrEqual(text.getBoundingClientRect().bottom);
    for (const y of [b.top + 2, b.bottom - 2])
      expect(button.contains(document.elementFromPoint(b.x + b.width / 2, y))).toBe(true);
  }
  expect(stats.getBoundingClientRect().bottom).toBeLessThanOrEqual(text.getBoundingClientRect().bottom + 1);
});

test('Recap visible to a screen reader: the open dialog is described by it', async () => {
  await die(slam);
  const dialog = one('dead-screen');
  const id = dialog?.getAttribute('aria-describedby');
  const description = id && document.getElementById(id)?.textContent;
  expect(description).toContain(slam.sentence);
  for (const row of slam.rows) expect(description).toContain(row.name);
  expect(description).toContain(slam.hint);
  expect(dialog?.getAttribute('role')).toBe('dialog');
  expect(dialog?.contains(document.activeElement)).toBe(true);
});

test.each([
  [1280, 720],
  [640, 360],
])('Recap visible: axe finds nothing wrong with the death screen at %i x %i', async (w, h) => {
  await page.viewport(w, h);
  await die(slam);
  const dialog = one('dead-screen');
  if (!dialog) throw new Error('no death screen');
  const { violations, passes } = await axe.run(dialog);
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  expect(passes.map((p) => p.id)).toContain('color-contrast');
});

test('Way on in a small window: Enter redeploys at once, and the keyboard can scroll the text', async () => {
  await page.viewport(640, 360);
  await die(slam);
  const text = one('dead-screen')?.querySelector<HTMLElement>('.dlg-body');
  expect(document.activeElement).toBe(one('death-respawn'));
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  expect(document.activeElement).toBe(text);
  if (!text) throw new Error('missing scroll region');
  expect(text.scrollHeight - text.clientHeight).toBeGreaterThan(20);
  expect(text.scrollTop).toBe(0);
  await userEvent.keyboard('{End}');
  // Native keyboard scrolling can take several compositor frames alongside the rendering suites.
  await expect
    .poll(() => text.scrollHeight - text.clientHeight - text.scrollTop, { timeout: 5000 })
    .toBeLessThanOrEqual(1);
  expect(document.activeElement).toBe(text);
  await userEvent.keyboard('{Tab}');
  expect(document.activeElement).toBe(one('death-respawn'));
  expect(flow).not.toHaveBeenCalled();
  await userEvent.keyboard('{Enter}');
  expect(flow).toHaveBeenCalledExactlyOnceWith('respawn');
});

test('Single source: one row and no empty rows', async () => {
  await die({ ...slam, rows: slam.rows.slice(0, 1) });
  expect(one('death-recap')?.querySelectorAll('dt')).toHaveLength(1);
});

test('Best depth: shown only in the endless Stacks, which count it', async () => {
  const best = () =>
    [...(one('death-stats')?.querySelectorAll('dt') ?? [])].find((e) => e.textContent === 'Best depth');
  await die(slam);
  expect(best()?.getClientRects()).toHaveLength(0);
  store.setState({ scene: 'stacks', telemetry: { deaths: 1, fellFor: 0, sectorsCleared: 0, bestDepth: 4 } });
  expect(best()?.getClientRects()).toHaveLength(1);
});

test('without a recap the death screen is as before', async () => {
  await die(null);
  expect(one('death-recap')?.getClientRects()).toHaveLength(0);
});

test('only a paid death shows the booked loss', async () => {
  store.setState({ deathCost: 120 });
  await die(slam);
  expect(one('death-cost')?.textContent).toBe('Lost: 120 Scrip');
  store.setState({ deathCost: 0 });
  await die(null);
  expect(one('death-cost')?.hidden).toBe(true);
});
