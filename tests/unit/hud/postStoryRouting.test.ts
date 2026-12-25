import { afterEach, describe, expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createSim, destroySim } from '../../../src/sim/create';
import type { StationKind } from '../../../src/sim/level/schema';
import { loadLevel } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import type { Sim } from '../../../src/sim/world/sim';

const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

/** The router in an outpost, with a story that talks as long as `talk.open` is true. */
function setup(depth: number, ending: string, talks = true) {
  const sim = createSim({ seed: 7, scene: 'hub' });
  sims.push(sim);
  loadLevel(sim as SimInternal, 'hub', depth);
  const talk = { open: false };
  const greeted: (string | undefined)[] = [];
  const panel = vi.fn();
  const hud = {
    updateCalibrationBench: vi.fn(),
    toggleCalibrationBench: vi.fn(),
    toggleStash: vi.fn(),
    updateStash: vi.fn(),
  };
  const router = createHubInteractionRouter({
    sim,
    hud: hud as never,
    registerHudCallbacks: false,
    openStationPanel: panel,
    isHubActive: () => true,
    storyEnding: () => ending,
    greetOperator: (_station, knot) => {
      greeted.push(knot);
      talk.open = talks;
    },
    hasActiveConversation: () => talk.open,
  });
  const close = () => {
    router.syncConversationHandoff({});
    talk.open = false;
    router.syncConversationHandoff(null);
  };
  return { router, greeted, panel, hud, close };
}

describe('closing talks at the stations', () => {
  test.each<[number, StationKind, string]>([
    [0, 'vending', 'post_story_vending'],
    [0, 'proptable', 'post_story_proptable'],
    [2, 'vending', 'post_story_hub3_sunil'],
    [3, 'dubbing', 'post_story_hub4_teddy'],
    [4, 'gate', 'post_story_hub5_ludo'],
  ])('hub depth %i, %s: talks once, then opens its own panel without a talk', (depth, station, knot) => {
    const { router, greeted, panel, close } = setup(depth, 'quiet');
    router.openHubStation(station, false);
    expect(greeted).toEqual([knot]);
    expect(panel).not.toHaveBeenCalled();
    close();
    expect(panel.mock.calls).toEqual([[station, false]]);

    router.openHubStation(station, false);
    expect(greeted).toHaveLength(1);
    expect(panel).toHaveBeenCalledTimes(2);
  });

  test('the bench still opens the calibration after its closing talk', () => {
    const { router, greeted, hud, close } = setup(3, 'renewal');
    router.openHubStation('gaffer', false);
    expect(greeted).toEqual(['post_story_hub4_marguerite']);
    close();
    expect(hud.toggleCalibrationBench).toHaveBeenCalledWith(true);
  });

  test('without an ending a plain greeting opens the panel at once', () => {
    const { router, greeted, panel } = setup(4, '', false);
    router.openHubStation('gate', false);
    expect(panel.mock.calls).toEqual([['gate', false]]);
    expect(greeted).toEqual(['greet_collapse_gate']);
  });

  test.each<[number, StationKind]>([
    [4, 'gate'],
    [2, 'proptable'],
    [2, 'dubbing'],
  ])('hub depth %i, %s: a chapter that starts with the greeting comes before the panel', (depth, station) => {
    const { router, panel, close } = setup(depth, '');
    router.openHubStation(station, false);
    expect(panel).not.toHaveBeenCalled();
    close();
    expect(panel.mock.calls).toEqual([[station, false]]);
  });
});
