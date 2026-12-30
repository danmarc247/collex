import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import { finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import { resumeFloor } from '../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  activeContract,
  CONTRACT_IDS,
  contractRecord,
  finishedReplays,
  hasContract,
  isScaledReplay,
  offersFor,
  onReplayFinished,
  type ReplayFinish,
  unlockedCombos,
} from '../../../../src/sim/systems/replayContracts';
import { type Command, noActions } from '../../../../src/sim/world/actions';
import { Enemy, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, killAll, summonBoss } from '../../fixtures/campaignRun';

const sims: SimInternal[] = [];
const listeners: (() => void)[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
  for (const off of listeners.splice(0)) off();
});

function start(save: ExtendedSaveData, seed = 7): SimInternal {
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  return sim;
}
const cleared = () => start(saveAt(4, { cleared: 3, level: 27 }));
function reopen(sim: SimInternal): SimInternal {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  if (!save) throw new Error('save refused');
  return start(save);
}
const send = (sim: SimInternal, command: Command) => step(sim, { ...noActions(), commands: [command] });
const deploy = (sim: SimInternal, zoneId: string, contract?: string) =>
  send(sim, { type: 'deploy_zone', zoneId, contract });
/** Every floor down to the boss, then the boss. */
function finish(sim: SimInternal, floors: number): void {
  for (let floor = 1; floor < floors; floor++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  killAll(sim, [summonBoss(sim)]);
  step(sim, noActions());
}

describe('contract offers', () => {
  // Scenario: Contract offers in play
  test('a level 27 player opens the board twice without a clear: same offers, ordinary replay stays', () => {
    const sim = cleared();
    for (const { id } of CAMPAIGN_ZONES) {
      const offers = offersFor(sim, id);
      expect(offers, id).toHaveLength(3);
      expect(new Set(offers.map((o) => o.id)).size, id).toBe(3);
      for (const offer of offers) {
        expect(offer.contracts.length).toBeGreaterThan(0);
        for (const contract of offer.contracts) expect(CONTRACT_IDS).toContain(contract);
      }
      expect(offersFor(sim, id)).toEqual(offers);
      expect(offersFor(reopen(sim), id)).toEqual(offers);
    }
    deploy(sim, 'splintered_web');
    expect(sim.level.zoneId).toBe('splintered_web');
    expect(isScaledReplay(sim)).toBe(true);
    expect(activeContract(sim)).toBeNull();
  });

  test('every contract is offered somewhere on the board, and no offer exists before 15 clears', () => {
    const sim = cleared();
    const seen = new Set(CAMPAIGN_ZONES.flatMap((z) => offersFor(sim, z.id)).flatMap((o) => o.contracts));
    expect([...seen].sort()).toEqual([...CONTRACT_IDS].sort());
    const early = start(saveAt(4, { cleared: 2, level: 26 }));
    for (const { id } of CAMPAIGN_ZONES) expect(offersFor(early, id)).toEqual([]);
    expect(offersFor(sim, 'wet_room_finale')).toEqual([]);
  });

  test('another character sees another board', () => {
    const board = (seed: number) => {
      const save = saveAt(4, { cleared: 3, level: 27 });
      save.seed = seed;
      const sim = start(save, seed);
      return CAMPAIGN_ZONES.map((z) => offersFor(sim, z.id).map((o) => o.id));
    };
    expect(board(11)).not.toEqual(board(12));
  });
});

describe('the active contract', () => {
  test('is chosen at deployment and stays after closing the game', () => {
    const sim = cleared();
    const offer = offersFor(sim, 'splintered_web')[1];
    if (!offer) throw new Error('no offer');
    deploy(sim, 'splintered_web', offer.id);
    expect(activeContract(sim)?.contracts).toEqual(offer.contracts);
    killAll(sim);
    step(sim, noActions());
    descend(sim);
    expect(activeContract(sim)?.contracts).toEqual(offer.contracts);
    const again = reopen(sim);
    expect(activeContract(again)).toBeNull();
    expect(resumeFloor(again)).toBe(true);
    expect(activeContract(again)).toMatchObject({ zoneId: 'splintered_web', contracts: offer.contracts });
    for (const id of offer.contracts) expect(hasContract(again, id)).toBe(true);
  });

  test('cannot be changed while the run is open, and an unknown contract does not start a run', () => {
    const sim = cleared();
    const [first, second] = offersFor(sim, 'splintered_web');
    deploy(sim, 'splintered_web', 'no_such_contract');
    expect(sim.level.zoneId).not.toBe('splintered_web');
    deploy(sim, 'splintered_web', first?.id);
    send(sim, { type: 'travel_hub', hubId: 'hub_collapse' });
    expect(activeContract(sim)).toBeNull();
    deploy(sim, 'splintered_web', second?.id);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    deploy(sim, 'splintered_web');
    expect(activeContract(sim)?.contracts).toEqual(first?.contracts);
  });

  test('a contract is refused before the campaign is cleared', () => {
    const sim = start(saveAt(4, { cleared: 1, level: 25 }));
    deploy(sim, 'splintered_web', 'blackout');
    expect(sim.world.get(Run)?.scene).toBe('hub');
    deployZone(sim, 'splintered_web');
    expect(isScaledReplay(sim)).toBe(false);
  });
});

describe('a finished replay', () => {
  test('is reported exactly once, counts once and survives a reload', () => {
    const got: ReplayFinish[] = [];
    listeners.push(onReplayFinished((_sim, f) => got.push(f)));
    const sim = cleared();
    const offers = offersFor(sim, 'splintered_web');
    deploy(sim, 'splintered_web', offers[0]?.id);
    finish(sim, 3);
    for (let i = 0; i < 30; i++) step(sim, noActions());
    expect(got).toEqual([{ zoneId: 'splintered_web', contracts: offers[0]?.contracts, finished: 1 }]);
    expect(finishedReplays(sim)).toBe(1);
    const again = reopen(sim);
    expect(finishedReplays(again)).toBe(1);
    expect(got).toHaveLength(1);
    expect(offersFor(again, 'splintered_web')).toEqual(offersFor(sim, 'splintered_web'));
    const boards = (s: SimInternal) => CAMPAIGN_ZONES.map((z) => offersFor(s, z.id).map((o) => o.id));
    expect(boards(again)).not.toEqual(boards(cleared()));
  });

  test('the fifteenth first clear is no replay', () => {
    const got: ReplayFinish[] = [];
    listeners.push(onReplayFinished((_sim, f) => got.push(f)));
    const sim = start(saveAt(4, { cleared: 2, level: 26 }));
    deployZone(sim, 'synaptic_cortex');
    finish(sim, 5);
    expect(got).toEqual([]);
    expect(finishedReplays(sim)).toBe(0);
  });
});

describe('horizontal mastery', () => {
  const toFinale = (sim: SimInternal) =>
    send(sim, { type: 'deploy_finale', chapter15Told: true, knowledge: 90, chapterTold: true } as Command);
  const inFinale = (sim: SimInternal) => finaleRuntime(sim) !== null;

  // Scenario: Horizontal mastery in play
  test('level 30 without a contract clear enters the finale, and contracts can be played afterward', () => {
    const sim = start(saveAt(4, { cleared: 3, level: 30 }));
    expect(contractRecord(sim)).toMatchObject({ stamps: 0, pairs: 0 });
    toFinale(sim);
    expect(inFinale(sim)).toBe(true);
    // Its twelve operatives fall, and the Pale Sovereign rises as for everybody else.
    for (let i = 0; i < 3600 && !finaleRuntime(sim)?.boss; i++) {
      if (finaleRuntime(sim)?.finale.phase === 'address') send(sim, { type: 'finale', say: 'address_done' });
      else step(sim, noActions());
      killAll(sim, finaleRuntime(sim)?.operatives.filter((e) => sim.world.has(e) && e.has(Enemy)) ?? []);
    }
    expect(finaleRuntime(sim)?.boss).toBeTruthy();

    const after = start(saveAt(4, { cleared: 3, level: 30, finaleBossDefeated: true }));
    for (const { id } of CAMPAIGN_ZONES) expect(offersFor(after, id), id).toHaveLength(3);
    const offer = offersFor(after, 'white_void')[0];
    deploy(after, 'white_void', offer?.id);
    expect(activeContract(after)).toMatchObject({ zoneId: 'white_void', contracts: offer?.contracts });
  });

  test('two contracts cleared alone unlock their pair, which is saved and gates nothing', () => {
    const sim = start(saveAt(4, { cleared: 3, level: 30 }));
    const played: string[] = [];
    while (unlockedCombos(sim).length === 0) {
      const next = CAMPAIGN_ZONES.flatMap(({ id: zone }) =>
        offersFor(sim, zone).map((offer) => ({ zone, id: offer.id })),
      ).find((o) => o.zone === 'white_void' && !played.includes(o.id));
      if (!next) throw new Error('no new contract on the board');
      played.push(next.id);
      deploy(sim, next.zone, next.id);
      finish(sim, 3);
      send(sim, { type: 'travel_hub', hubId: 'hub_collapse' });
      if (played.length > 5) throw new Error('no pair unlocked');
    }
    const again = reopen(sim);
    expect(unlockedCombos(again)).toEqual(unlockedCombos(sim));
    expect(contractRecord(again)).toEqual(contractRecord(sim));
    expect(contractRecord(again).pairs).toBeGreaterThan(0);
    const pairs = CAMPAIGN_ZONES.flatMap(({ id }) => offersFor(again, id)).filter(
      (o) => o.contracts.length === 2,
    );
    expect(pairs.length).toBeGreaterThan(0);
    toFinale(again);
    expect(inFinale(again)).toBe(true);
  });
});

describe('saves', () => {
  test('an old save starts at zero and damaged contract state falls back without losing the character', () => {
    const save = JSON.parse(JSON.stringify(saveAt(4, { cleared: 3, level: 27 })));
    expect(save).not.toHaveProperty('replayContracts');
    expect(finishedReplays(start(save))).toBe(0);
    for (const replayContracts of [4, { finished: -1 }, { finished: 2, cleared: { nonsense: 'x' } }]) {
      const parsed = parseSave({ ...save, replayContracts });
      if (!parsed) throw new Error('save refused');
      const sim = start(parsed);
      expect(finishedReplays(sim)).toBe(0);
      expect(sim.world.get(Run)?.level).toBe(27);
    }
    const bad = { splintered_web: { seed: 5, finished: 1, opened: {}, contracts: ['nonsense'] } };
    const parsed = parseSave({ ...save, zoneRuns: bad });
    expect(parsed).toMatchObject({ zoneRuns: { splintered_web: { seed: 5, finished: 1 } } });
  });
});
