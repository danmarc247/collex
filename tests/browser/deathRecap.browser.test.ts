import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import type { DeathRecapState, HudIntents } from '../../src/game/hud/state';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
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
    { name: 'STEAM VENT · ground hazard', amount: 21, share: 10 },
  ],
  hint: 'Dodge when it swings: nothing hits you during a dodge.',
};
/** Pictures for a review: set VITE_SHOTS to a folder in the project, seen from this file. */
const shots: string | undefined = import.meta.env.VITE_SHOTS;

let host: HTMLElement;
let hud: ReturnType<typeof createHud>;
let store: ReturnType<typeof createHudStore>;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});
const one = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function die(recap: DeathRecapState | null) {
  store.setState({ flow: 'playing' });
  store.setState({ deathRecap: recap });
  store.setState({ flow: 'dead', kills: 212, place: 'SODIUM LIGHTBOX', depth: 2 });
  await new Promise((r) => setTimeout(r, 800));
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
  const button = one('death-respawn');
  button?.scrollIntoView({ block: 'center' });
  const b = button?.getBoundingClientRect();
  if (!button || !b) throw new Error('no button');
  expect(button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))).toBe(true);
});

test('Recap visible to a screen reader: the open dialog is described by it', async () => {
  await die(slam);
  const dialog = one('dead-screen');
  const id = dialog?.getAttribute('aria-describedby');
  expect(id && document.getElementById(id)?.textContent).toContain(slam.sentence);
  expect(dialog?.getAttribute('role')).toBe('dialog');
  expect(dialog?.contains(document.activeElement)).toBe(true);
});

test('Single source: one row and no empty rows', async () => {
  await die({ ...slam, rows: slam.rows.slice(0, 1) });
  expect(one('death-recap')?.querySelectorAll('dt')).toHaveLength(1);
});

test('without a recap the death screen is as before', async () => {
  await die(null);
  expect(one('death-recap')?.getClientRects()).toHaveLength(0);
});
