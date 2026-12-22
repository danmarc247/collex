/** The gates of Outposts III to V once their Sector is clear. Their talks wait for the owner. */
import { expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/hud/hubInteractionRouter';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { makeSim } from '../sim/helpers';

/** Uses the gate `times` times and returns every knot it plays there, and the panels it opens. */
function useGate(depth: number, cleared: number, times: number) {
  const sim = makeSim({ scene: 'hub', save: saveAt(depth, { cleared }) });
  const greetOperator = vi.fn();
  const openStationPanel = vi.fn();
  const hud = new Proxy({}, { get: () => () => undefined });
  const router = createHubInteractionRouter({
    sim,
    hud: hud as Parameters<typeof createHubInteractionRouter>[0]['hud'],
    openStationPanel,
    greetOperator,
    hasActiveConversation: () => false,
    seenBeatIds: new Set<string>(),
  });
  for (let i = 0; i < times; i++) router.openHubStation('gate', false);
  const knots = greetOperator.mock.calls.flat().filter((a) => /_all_zones_clear$/.test(String(a)));
  return { knots, panels: openStationPanel.mock.calls.length };
}

test.each(ROUTE.slice(2).map((s) => [s.name, s.depth] as const))(
  '%s: no talk plays before the owner has read it, and the panel opens',
  (_name, depth) => {
    expect(useGate(depth, 3, 2)).toEqual({ knots: [], panels: 2 });
  },
);
