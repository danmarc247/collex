import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createRefusalNotice } from '../../src/game/finale/refusalNotice';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { placeName } from '../../src/sim/level/place';
import {
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
} from '../../src/sim/systems/sectorClearance';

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

  const arena = placeName('stacks', 0, 'wet_room_finale');
  const none = {
    ...getSectorClearanceHudSnapshot(createSectorClearanceState({ initialHostiles: 12 })),
    remainingHostiles: 0,
  } as HudState['sectorClearance'];
  // Two rows of text in the box, as most lines of the story.
  const WORDS =
    'Porcelain, two and a half of you, and completely dry. It steps over each of the twelve, careful.';
  const said = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: 900 + i, speaker: 'sovereign', line: `${i}: ${WORDS}` }));
  const boxes = () =>
    [...host.querySelectorAll('.bark')].map((b) => b.getBoundingClientRect()).filter((r) => r.height > 0);

  test.each([
    [1280, 720],
    [1100, 620],
  ])('One line during a fight: a single box, directly above the action bar (%i x %i)', async (w, h) => {
    await page.viewport(w, h);
    const boss = { hp: 4000 } as never;
    store.setState({
      flow: 'playing',
      scene: 'stacks',
      place: arena,
      boss,
      sectorClearance: none,
      barks: said(4),
    });
    const [box, ...more] = boxes();
    expect(more).toEqual([]);
    const bar = find('.ad-vitals').getBoundingClientRect();
    expect(box?.bottom).toBeLessThanOrEqual(bar.top);
    expect(bar.top - (box?.bottom ?? 0)).toBeLessThan(24);
    expect(box?.top).toBeGreaterThan(h * 0.7);

    // A prompt keeps its place, the line stands above it.
    store.setState({ prompt: { station: 'exit', text: 'Exit sealed.' } as unknown as HudState['prompt'] });
    const prompt = find('.prompt').getBoundingClientRect();
    expect(prompt.height).toBeGreaterThan(0);
    expect(boxes()[0]?.bottom).toBeLessThanOrEqual(prompt.top);
    store.setState({ prompt: null });

    // The same on any floor, with an enemy near instead of a boss.
    const me = { x: 0, z: 0, angle: 0 };
    store.setState({ place: placeName('stacks', 1), boss: null, me, dots: [{ x: 5, z: 0, kind: 'enemy' }] });
    expect(boxes()).toHaveLength(1);
    store.setState({ dots: [] });
    // The pause shows more at once, but never over the player, who stands in the middle.
    expect(boxes().length).toBeGreaterThan(1);
    expect(boxes()[0]?.top).toBeGreaterThan(h / 2 + 50);
  });

  test('Closing lines first: the names of the loot wait until the talk is closed', () => {
    const lines = [{ speaker: 'stage', line: 'The porcelain comes apart.' }];
    const conversation = { lines, choices: [] };
    store.setState({ flow: 'playing', place: arena, boss: null, sectorClearance: none, conversation });
    const labels = () => getComputedStyle(find('.loot-labels')).visibility;
    expect(labels()).toBe('hidden');
    store.setState({ conversation: null });
    expect(labels()).toBe('visible');
  });
});
