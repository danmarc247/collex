import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import type { WeaponClass } from '../../../src/sim/items/types';
import { toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems';
import { getActiveMarks, insideMark } from '../../../src/sim/systems/provingBay/trials/marks';
import { ringOf } from '../../../src/sim/systems/provingBay/trials/rooms';
import { walkable } from '../../../src/sim/world/nav';
import {
  PROVING_TRIALS,
  TRIAL_IDS,
  TRIAL_RULES,
  TRIAL_START_RING,
  type TrialId,
} from '../../../src/sim/world/provingTrials.data';
import { Health, Player } from '../../../src/sim/world/traits';
import { pilotTrial } from '../fixtures/trialPilot';
import {
  actions,
  equipWeapon,
  hpOf,
  inv,
  makeSim,
  must,
  placePlayer,
  player,
  playerRec,
  runState,
} from './helpers';

const START = { type: 'proving_trial', action: 'start' } as const;
const WEAPON_CLASSES = ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const satisfies WeaponClass[];
const LIMIT = 60 * 240;

const trialOf = (sim: SimInternal) => must(sim.provingBay).trial;

/** In Outpost-04, hurt, tired and with a known belt, so a loan that is not returned shows at once. */
function setup(chassis: TrialId, weapon?: WeaponClass, seed = 7): SimInternal {
  const sim = makeSim({ scene: 'hub', seed });
  setActiveChassisProfile(sim, chassis);
  if (weapon) equipWeapon(sim, weapon);
  step(sim, actions());
  inv(sim).stims = 2;
  inv(sim).currencies.scrip = 900;
  player(sim).set(Health, { hp: 37, max: must(player(sim).get(Health)).max });
  return sim;
}

/** Everything a character owns or has earned, as a save would hold it, without the list of finished trials. */
function owned(sim: SimInternal) {
  const { provingTrials: _, ...rest } = toSave(sim) as ReturnType<typeof toSave> & {
    provingTrials?: unknown;
  };
  return rest;
}

/** Starts the trial and steps into the ring. Returns health and energy as they were just before the loan. */
function enter(sim: SimInternal) {
  step(sim, actions({ commands: [START] }));
  const { center } = must(sim.provingBay);
  expect(trialOf(sim)?.phase).toBe('waiting');
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  player(sim).set(Player, { ...playerRec(sim), energy: 41 });
  step(sim, actions());
  const loan = must(must(trialOf(sim)).loan);
  expect(hpOf(player(sim))).toBe(must(player(sim).get(Health)).max);
  expect(playerRec(sim).energy).toBe(playerRec(sim).energyMax);
  return { hp: loan.hp, energy: loan.energy };
}

function play(sim: SimInternal, until: () => boolean, careless = false): number {
  let n = 0;
  while (!until() && n < LIMIT) {
    step(sim, pilotTrial(sim, { careless }));
    n++;
  }
  expect(until(), `trial stuck: ${JSON.stringify(trialOf(sim))}`).toBe(true);
  return n;
}

const cues = (sim: SimInternal) => sim.events.flatMap((e) => (e.type === 'trial' ? [e.cue] : []));

describe('the nine rooms', () => {
  test.each(TRIAL_IDS)(
    '%s has three rooms whose marks, rings and strikes fit the floor and the cycle',
    (id) => {
      const { rooms } = PROVING_TRIALS[id];
      expect(rooms).toHaveLength(3);
      for (const seed of [1, 7, 42]) {
        const sim = makeSim({ scene: 'hub', seed });
        const { center, bounds } = must(sim.provingBay);
        for (const spot of [TRIAL_START_RING, ...rooms.flatMap((r) => r.rings ?? [])]) {
          const x = center.x + spot.x;
          const z = center.z + spot.z;
          expect(walkable(sim.nav, x, z)).toBe(true);
          expect(x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ).toBe(true);
        }
      }
      for (const room of rooms) {
        expect(room.strikes.length).toBeGreaterThan(0);
        for (const s of room.strikes) {
          // Under half a second nobody can answer a mark.
          expect(s.warn).toBeGreaterThanOrEqual(54);
          expect(s.at + s.warn).toBeLessThan(room.cycle);
        }
      }
    },
  );

  test('each trial asks for what its chassis is good at', () => {
    const asks = (id: TrialId) => new Set(PROVING_TRIALS[id].rooms.flatMap((r) => r.beats.map((b) => b.do)));
    expect(PROVING_TRIALS.vanguard_breacher.rooms.every((r) => r.beats.some((b) => b.do === 'dodge'))).toBe(
      true,
    );
    expect(PROVING_TRIALS.optic_marksman.rooms.every((r) => r.beats.some((b) => b.do === 'hold'))).toBe(true);
    expect(PROVING_TRIALS.arc_technician.rooms.every((r) => r.beats.some((b) => b.do === 'skill'))).toBe(
      true,
    );
    expect(asks('vanguard_breacher').has('skill')).toBe(false);
  });
});

describe('every chassis with every weapon', () => {
  const pairs = TRIAL_IDS.flatMap((id) => WEAPON_CLASSES.map((w) => [id, w] as const));
  test.each(pairs)('%s finishes its trial with the %s and leaves with what it had', (id, weapon) => {
    const sim = setup(id, weapon);
    const before = owned(sim);
    const real = enter(sim);
    play(sim, () => !trialOf(sim));
    expect(sim.provingTrials).toEqual([id]);
    expect(hpOf(player(sim))).toBe(real.hp);
    expect(playerRec(sim).energy).toBeCloseTo(real.energy, 5);
    expect(owned(sim)).toEqual(before);
    expect(sim.brokenProps.size).toBe(0);
    expect(runState(sim).flow).toBe('playing');
  });
});

describe('failing and retrying', () => {
  // Scenario: Failing the final obstacle
  test.each(TRIAL_IDS)('%s: failing the last room starts that room again at once and loses nothing', (id) => {
    const sim = setup(id);
    const before = owned(sim);
    enter(sim);
    play(sim, () => trialOf(sim)?.room === 2 && trialOf(sim)?.phase === 'live');
    let failed = 0;
    for (let n = 0; n < LIMIT && failed === 0; n++) {
      // Stands in whatever is marked and never moves out.
      const mark = getActiveMarks(must(trialOf(sim)), must(sim.provingBay).center)[0];
      if (mark) placePlayer(sim, mark.shape === 'cone' ? mark.x - 0.5 : mark.x, mark.z);
      step(sim, actions());
      if (cues(sim).includes('retry')) failed = n;
    }
    const trial = must(trialOf(sim));
    expect(failed).toBeGreaterThan(0);
    expect(trial).toMatchObject({ phase: 'live', room: 2, round: 0, beat: 0, held: 0, retries: 1 });
    expect(hpOf(player(sim))).toBe(must(player(sim).get(Health)).max);
    expect(playerRec(sim).energy).toBe(playerRec(sim).energyMax);
    expect(sim.events.some((e) => e.type === 'playerDeath')).toBe(false);
    expect(owned(sim)).toEqual(before);
    // The earlier rooms stay done, and the trial can still be finished.
    play(sim, () => !trialOf(sim));
    expect(sim.provingTrials).toEqual([id]);
    expect(owned(sim)).toEqual(before);
  });

  test('the first cycle of a room neither hurts nor counts', () => {
    const sim = setup('vanguard_breacher');
    enter(sim);
    const { cycle } = must(PROVING_TRIALS.vanguard_breacher.rooms[0]);
    const seen: string[] = [];
    for (let i = 0; i < cycle - 1; i++) {
      expect(trialOf(sim)?.phase).toBe('demo');
      // Dodging through the shown strike is no progress either.
      step(sim, actions({ dodge: i % 60 === 0 }));
      placePlayer(sim, must(sim.provingBay).center.x - 2.2, must(sim.provingBay).center.z + 1.2);
      seen.push(...cues(sim));
    }
    expect(seen).toContain('warn');
    expect(seen).not.toContain('strike');
    expect(hpOf(player(sim))).toBe(must(player(sim).get(Health)).max);
    expect(trialOf(sim)).toMatchObject({ round: 0, beat: 0 });
  });

  test('one hit leaves half of the training health and a cone or circle only hurts inside its mark', () => {
    const sim = setup('vanguard_breacher');
    enter(sim);
    play(sim, () => trialOf(sim)?.phase === 'live');
    const { center } = must(sim.provingBay);
    const max = must(player(sim).get(Health)).max;
    placePlayer(sim, center.x - 2.2, center.z - 2.4);
    while (!cues(sim).includes('strike')) step(sim, actions());
    expect(hpOf(player(sim))).toBe(max);
    placePlayer(sim, center.x - 2.2, center.z + 1.2);
    step(sim, actions());
    while (!cues(sim).includes('strike')) step(sim, actions());
    expect(hpOf(player(sim))).toBeCloseTo(max * (1 - TRIAL_RULES.hitShare), 5);
    expect(trialOf(sim)?.retries).toBe(0);
  });

  test('a late follow-up starts the round again without a failure', () => {
    const sim = setup('arc_technician');
    enter(sim);
    play(sim, () => trialOf(sim)?.phase === 'live' && trialOf(sim)?.beat === 1);
    const { center } = must(sim.provingBay);
    placePlayer(sim, center.x - 3.4, center.z + 3.4);
    let slipped = false;
    for (let i = 0; i < 200 && !slipped; i++) {
      step(sim, actions());
      slipped = cues(sim).includes('slip');
    }
    expect(slipped).toBe(true);
    expect(trialOf(sim)).toMatchObject({ beat: 0, retries: 0 });
  });

  test('holding counts only while standing still in the lit ring', () => {
    const sim = setup('optic_marksman');
    enter(sim);
    play(sim, () => trialOf(sim)?.phase === 'live');
    const { center } = must(sim.provingBay);
    const ring = must(must(ringOf(must(trialOf(sim)))).ring);
    placePlayer(sim, center.x + ring.x, center.z + ring.z);
    for (let i = 0; i < 20; i++) step(sim, actions());
    const held = must(trialOf(sim)).held;
    expect(held).toBeGreaterThan(15);
    placePlayer(sim, center.x + ring.x + 2, center.z + ring.z + 1);
    for (let i = 0; i < 10; i++) step(sim, actions());
    expect(must(trialOf(sim)).held).toBe(held);
  });
});

test('two runs with the same seed and the same input are equal', () => {
  const record = () => {
    const sim = setup('arc_technician', 'baton', 11);
    enter(sim);
    const log: unknown[] = [];
    for (let i = 0; i < 900; i++) {
      step(sim, pilotTrial(sim));
      if (i % 30 === 0) log.push(structuredClone(trialOf(sim)), hpOf(player(sim)));
    }
    return log;
  };
  expect(record()).toEqual(record());
});

test('a mark covers its circle and its cone and nothing else', () => {
  const circle = {
    shape: 'circle',
    x: 0,
    z: 0,
    angle: 0,
    arc: Math.PI * 2,
    range: 2,
    fill: 1,
    left: 0,
  } as const;
  expect(insideMark(circle, { x: 1.9, z: 0 })).toBe(true);
  expect(insideMark(circle, { x: 2.1, z: 0 })).toBe(false);
  const cone = { ...circle, shape: 'cone', angle: Math.PI / 2, arc: 1 } as const;
  expect(insideMark(cone, { x: 1, z: 0.3 })).toBe(true);
  expect(insideMark(cone, { x: -1, z: 0 })).toBe(false);
  expect(insideMark(cone, { x: 1, z: 1 })).toBe(false);
});
