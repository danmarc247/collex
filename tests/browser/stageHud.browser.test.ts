import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createRefusalNotice } from '../../src/game/finale/refusalNotice';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';
import { placeName } from '../../src/sim/level/place';

describe('the interface on the last stage', () => {
  let host: HTMLElement;
  let hud: Hud;
  const store = createHudStore();
  const noop = () => {};
  const intents: HudIntents = {
    command: noop,
    flow: noop,
    openStation: noop,
    toggleInventory: noop,
    settings: noop,
    uiSound: noop,
  };
  const find = (selector: string) => host.querySelector(selector) as HTMLElement;
  const label = (id: string) => getComputedStyle(find(`[data-testid=${id}]`), '::before').content;

  beforeEach(() => {
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0';
    document.body.append(host);
    hud = createHud(host, store, intents);
    hud.registerWidget(createRefusalNotice());
  });
  afterEach(() => {
    hud.dispose();
    host.remove();
  });

  test('HUD relabel: the minimap is hidden and the two bars carry their new labels, only here', async () => {
    await page.viewport(1280, 720);
    store.setState({ flow: 'playing', place: placeName('stacks', 0, 'wet_room_finale') });
    expect(find('.minimap-radar-wrap').getClientRects()).toHaveLength(0);
    expect(find('.minimap-coords').getClientRects()).toHaveLength(0);
    expect(label('dock-hp')).toBe('"RETENTION INDEX"');
    expect(label('dock-energy')).toBe('"STIM / ADRENALINE BUFFER"');
    for (const id of ['dock-hp', 'dock-energy']) {
      const track = find(`[data-testid=${id}] .ad-rail-track`).getBoundingClientRect();
      expect(track.width).toBeGreaterThan(40);
    }

    store.setState({ place: placeName('hub', 4) });
    expect(find('.minimap-radar-wrap').getClientRects().length).toBeGreaterThan(0);
    expect(label('dock-hp')).toBe('none');
  });

  test('Closing lines first: the names of the loot wait until the lines are gone', () => {
    const arena = placeName('stacks', 0, 'wet_room_finale');
    const done = { remainingHostiles: 0 } as never;
    store.setState({ flow: 'playing', place: arena, boss: null, sectorClearance: done, barks: [] });
    const labels = () => getComputedStyle(find('.loot-labels')).visibility;
    expect(labels()).toBe('visible');
    store.setState({ barks: [{ id: 900, speaker: 'stage', line: 'It kneels, and opens.' }] });
    expect(labels()).toBe('hidden');
    for (const row of host.querySelectorAll('.bark')) row.remove();
    expect(labels()).toBe('visible');
  });
});
