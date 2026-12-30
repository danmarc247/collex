/** The replay board every gate shows: the same choices everywhere, and commands the simulation takes. */
import { afterEach, describe, expect, test } from 'vitest';
import { createOutpostFeed } from '../../../src/game/contracts/outpostFeed';
import { buildReplayBoard, type ReplayBoardState } from '../../../src/game/contracts/replayBoard';
import { boardZone } from '../../../src/game/hud/stations/replayBoard';
import { atlasZoneAccess } from '../../../src/game/hud/worldMap';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import {
  activeContract,
  activeReplay,
  clearedCampaignZones,
  getOnboardingStage,
} from '../../../src/sim/systems';
import { CAMPAIGN_ZONES } from '../../../src/sim/systems/campaignXp';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { type Command, noActions } from '../../../src/sim/world/actions';
import { Run } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { descend, killAll, summonBoss } from '../fixtures/campaignRun';
import { inv } from '../sim/helpers';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function start(cleared = 3): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared, level: 27 }) }) as SimInternal;
  sims.push(sim);
  return sim;
}
const send = (sim: SimInternal, ...commands: Command[]) => step(sim, { ...noActions(), commands });
const visit = (sim: SimInternal, depth: number) =>
  send(sim, { type: 'travel_hub', hubId: ROUTE[depth]?.hub as 'hub_foundry' });
function boardOf(sim: SimInternal): ReplayBoardState {
  const board = buildReplayBoard(sim);
  if (!board) throw new Error('no board');
  return board;
}

describe('gate parity', () => {
  test('Full services follow scaling at all five outposts', () => {
    const early = start(2);
    early.world.set(Run, (r) => ({ ...r, level: 30, sectorsCleared: 99 }));
    expect(getOnboardingStage(early)).toBe(2);
    const sim = start();
    for (const { depth } of ROUTE) {
      visit(sim, depth);
      expect(getOnboardingStage(sim)).toBe(3);
      const bag = inv(sim);
      bag.stims = 0;
      bag.currencies.scrip = 500;
      send(sim, { type: 'buy', station: 'merchant', index: -1 });
      expect(bag.stims).toBe(1);
      expect(bag.currencies.scrip).toBeLessThan(500);
      send(sim, { type: 'proving_trial', action: 'start' });
      expect(sim.provingBay?.trial?.phase).toBe('waiting');
      send(sim, { type: 'proving_trial', action: 'leave' });
    }
  });
  test('all five gates show the same 15 Zones and offers, and suggest a Zone of their own Sector', () => {
    const sim = start();
    const first = boardOf(sim);
    expect(first.zones.map((z) => z.id)).toEqual(CAMPAIGN_ZONES.map((z) => z.id));
    for (const stop of ROUTE) {
      visit(sim, stop.depth);
      expect(sim.world.get(Run)).toMatchObject({ scene: 'hub', depth: stop.depth });
      const board = boardOf(sim);
      expect(board.zones).toEqual(first.zones);
      expect(stop.zones.map((z) => z.id)).toContain(board.suggestedZoneId);
      for (const zone of board.zones) expect(zone.offers).toHaveLength(3);
    }
  });

  test('there is no board before 15 clears, nor inside a Zone', () => {
    expect(buildReplayBoard(start(2))).toBeNull();
    const sim = start();
    send(sim, { type: 'deploy_zone', zoneId: 'white_void' });
    expect(buildReplayBoard(sim)).toBeNull();
  });
});

// Scenario: Returning to the gate at level 27
test.each(ROUTE)(
  'at level 27 the gate of $name leads to every cleared Zone in one command',
  ({ depth }) => {
    for (const { id } of CAMPAIGN_ZONES) {
      const sim = start();
      expect(clearedCampaignZones(sim)).toBe(15);
      visit(sim, depth);
      send(sim, { type: 'deploy_zone', zoneId: id });
      expect(activeReplay(sim), id).toMatchObject({ zoneId: id, floor: 1, contracts: [] });
      destroySim(sims.pop() as SimInternal);
    }
  },
  60_000,
);

test('the finale still asks for level 30 after a replay at level 27', () => {
  const feed = createOutpostFeed(() => null);
  const gate = feed(start()).outpostGate;
  expect(gate?.finale?.missing).toContain('level');
  expect(gate?.finale?.missing).not.toContain('zones');
});

describe('an open run', () => {
  test('is suggested, keeps its contract, and gives the board back when it ends', () => {
    const sim = start();
    const feed = createOutpostFeed(() => null);
    const before = feed(sim).replayBoard;
    expect(feed(sim).replayBoard).toBe(before);
    const offer = before?.zones.find((z) => z.id === 'white_void')?.offers[0];
    if (!offer) throw new Error('no offer');
    send(sim, { type: 'deploy_zone', zoneId: 'white_void', contract: offer.id });
    expect(feed(sim).replayBoard).toBeNull();
    killAll(sim);
    step(sim, noActions());
    descend(sim);
    send(sim, { type: 'travel_hub', hubId: 'hub_foundry' });
    const open = feed(sim).replayBoard;
    const zone = open && boardZone(open, undefined);
    expect(zone).toMatchObject({ id: 'white_void', running: true, nextFloor: 2, signed: { id: offer.id } });
    expect(open && boardZone(open, 'amber_dew')?.running).toBe(false);

    send(sim, { type: 'deploy_zone', zoneId: 'white_void' });
    expect(activeContract(sim)?.contracts).toEqual(offer.contracts);
    for (let floor = 2; floor < 3; floor++) {
      killAll(sim);
      step(sim, noActions());
      descend(sim);
    }
    killAll(sim, [summonBoss(sim)]);
    step(sim, noActions());
    send(sim, { type: 'travel_hub', hubId: 'hub_foundry' });
    const after = feed(sim).replayBoard;
    expect(after?.zones.find((z) => z.id === 'white_void')?.running).toBe(false);
    expect(after?.record.stamps).toBe(1);
  });
});

// Scenario: Replay from any outpost
test('the atlas follows the gates: any cleared Zone from any outpost', () => {
  const sim = start();
  visit(sim, 0);
  const place = { scene: 'hub', depth: 0, replayBoard: boardOf(sim) } as const;
  const campaign = { openZones: CAMPAIGN_ZONES.map((z) => z.id) } as never;
  expect(atlasZoneAccess('synaptic_cortex', { ...place, campaign }).command).toEqual({
    type: 'deploy_zone',
    zoneId: 'synaptic_cortex',
  });
  const before = atlasZoneAccess('synaptic_cortex', { ...place, campaign, replayBoard: null });
  expect(before.command).toBeNull();
  expect(before.note).toMatch(/^Deploy at/);
});
