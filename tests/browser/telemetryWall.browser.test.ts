/** Outpost I: the telemetry wall opens for a player and shows 3 of 3 plaques. */

import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { clearedSector1Zones, TELEMETRY_WALL_SPOT } from '../../src/game/contracts/telemetryWall';
import { createHubAccess } from '../../src/game/game/hubAccess';
import { createHud, createHudStore } from '../../src/game/hud';
import { stationPrompt } from '../../src/game/hudSync/place';
import { SECTOR_01_ZONE_IDS } from '../../src/sim/npc/hubProgression';
import { ensureSector1State, setSector1Progress } from '../../src/sim/systems/flowState';
import { markZoneCleared } from '../../src/sim/systems/sectorProgress';
import { Run } from '../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, run } from '../unit/sim/helpers';
import { capture } from './fixtures/captureScene';

const shots = import.meta.env.VITE_REVIEW_SHOTS;

test('the prompt and the L key open the wall with every plaque lit', async () => {
  const sim = makeSim({ scene: 'hub', seed: 7 });
  const s1 = ensureSector1State(sim);
  const all = SECTOR_01_ZONE_IDS.reduce((p, id) => markZoneCleared(p, id).state, s1.progress);
  setSector1Progress(sim, s1, all);
  const front = { x: TELEMETRY_WALL_SPOT.x, z: TELEMETRY_WALL_SPOT.z + 1 };
  placePlayer(sim, front.x, front.z);
  run(sim, actions(), 2);
  expect(clearedSector1Zones(sim)).toEqual(SECTOR_01_ZONE_IDS);

  await capture(sim, front, 'telemetry-wall');

  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  const access = createHubAccess({
    sim,
    hud,
    store,
    modules: { audio: null, narrator: null } as never,
    known: {},
    testMode: true,
    command: () => {},
    bark: () => {},
    inputCaptured: () => false,
    persist: () => {},
  });
  try {
    const prompt = stationPrompt(must(sim.world.get(Run)), front);
    store.setState({ flow: 'playing', scene: 'hub', depth: 0, prompt });
    const shown = host.querySelector('[data-testid=hud-prompt]');
    await expect.poll(() => shown?.textContent).toBe('F  Read the telemetry wall [L]');

    const panel = must(host.querySelector<HTMLElement>('[data-testid=telemetry-wall-panel]'));
    const statuses = () =>
      SECTOR_01_ZONE_IDS.map((id) =>
        panel.querySelector(`[data-testid=telemetry-wall-boss-${id}]`)?.getAttribute('data-defeated'),
      );
    expect(panel.checkVisibility()).toBe(false);
    expect(access.openNearStation()).toBe(true);
    expect(panel.checkVisibility()).toBe(true);
    expect(statuses()).toEqual(['true', 'true', 'true']);
    if (shots) {
      await page.viewport(1280, 720);
      await page.screenshot({ path: `${shots}/telemetry-panel.png` });
    }
    hud.toggleTelemetryWall(false);
    await expect.poll(() => panel.checkVisibility()).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' }));
    expect(panel.checkVisibility()).toBe(true);
  } finally {
    access.dispose();
    hud.dispose();
    host.remove();
  }
}, 90_000);
