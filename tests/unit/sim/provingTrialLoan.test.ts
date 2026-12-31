/** Borrowed health, energy and stims go back for every way a trial can end. */
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { parseSave, salvageSave, toSave } from '../../../src/sim/save';
import { deployToSector, step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { PLAYER } from '../../../src/sim/tuning';
import { TRIAL_IDS, TRIAL_RULES, TRIAL_START_RING } from '../../../src/sim/world/provingTrials.data';
import { Health, Player } from '../../../src/sim/world/traits';
import { pilotTrial } from '../fixtures/trialPilot';
import {
  actions,
  hpOf,
  inv,
  makeSim,
  must,
  placePlayer,
  player,
  playerPos,
  playerRec,
  runState,
} from './helpers';

const START = { type: 'proving_trial', action: 'start' } as const;
const LEAVE = { type: 'proving_trial', action: 'leave' } as const;
const trialOf = (sim: SimInternal) => sim.provingBay?.trial;

function running(stims = 2) {
  const sim = makeSim({ scene: 'hub', seed: 7 });
  step(sim, actions());
  inv(sim).stims = stims;
  inv(sim).currencies.scrip = 900;
  player(sim).set(Health, { hp: 23, max: must(player(sim).get(Health)).max });
  const saved = toSave(sim);
  step(sim, actions({ commands: [START] }));
  const { center } = must(sim.provingBay);
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  player(sim).set(Player, { ...playerRec(sim), energy: 30 });
  step(sim, actions());
  const loan = must(must(trialOf(sim)).loan);
  expect(hpOf(player(sim))).toBeGreaterThan(23);
  return { sim, hp: loan.hp, energy: loan.energy, saved };
}

function expectReturned({ sim, hp, energy, saved }: ReturnType<typeof running>) {
  expect(trialOf(sim) ?? null).toBeNull();
  expect(hpOf(player(sim))).toBe(hp);
  // Leaving happens at the start of a step, which then refills energy once as always.
  expect(playerRec(sim).energy).toBeGreaterThanOrEqual(energy);
  expect(playerRec(sim).energy).toBeLessThanOrEqual(energy + PLAYER.energyRegenPerSecond / 60 + 1e-6);
  expect(sim.p.stimSteps).toBe(0);
  expect(toSave(sim).inventory).toEqual(saved.inventory);
}

describe('what was borrowed goes back', () => {
  test('after leaving by command, also with a training stim still running', () => {
    const r = running();
    player(r.sim).set(Health, { hp: 10, max: must(player(r.sim).get(Health)).max });
    step(r.sim, actions({ commands: [{ type: 'useStim' }] }));
    expect(r.sim.p.stimSteps).toBeGreaterThan(0);
    step(r.sim, actions({ commands: [LEAVE] }));
    expectReturned(r);
  });

  test('after a failure and then leaving', () => {
    const r = running();
    for (let i = 0; i < 3000 && must(trialOf(r.sim)).retries === 0; i++)
      step(r.sim, pilotTrial(r.sim, { careless: true }));
    expect(must(trialOf(r.sim)).retries).toBe(1);
    step(r.sim, actions({ commands: [LEAVE] }));
    expectReturned(r);
  });

  test('after walking away: a short step outside is forgiven, a long one ends the trial', () => {
    const r = running();
    const { bounds } = must(r.sim.provingBay);
    placePlayer(r.sim, bounds.minX - 1.5, bounds.maxZ - 1);
    for (let i = 0; i < 60; i++) step(r.sim, actions());
    expect(trialOf(r.sim)).toBeTruthy();
    // Outside the bay an injection is still a training one.
    player(r.sim).set(Health, { hp: 10, max: must(player(r.sim).get(Health)).max });
    step(r.sim, actions({ commands: [{ type: 'useStim' }] }));
    expect(inv(r.sim).stims).toBe(2);
    for (let i = 0; i < TRIAL_RULES.outsideSteps && trialOf(r.sim); i++) step(r.sim, actions());
    expectReturned(r);
  });

  test('after going far away, at once', () => {
    const r = running();
    const { bounds } = must(r.sim.provingBay);
    placePlayer(r.sim, bounds.minX - TRIAL_RULES.outsideMetres - 1, bounds.maxZ + 1);
    step(r.sim, actions());
    expectReturned(r);
  });

  test('after travelling to a Zone', () => {
    const r = running();
    deployToSector(r.sim, 'tenement');
    expect(r.sim.provingBay).toBeNull();
    expect(hpOf(player(r.sim))).toBe(r.hp);
    expect(playerRec(r.sim).energy).toBeCloseTo(r.energy, 5);
    expect(inv(r.sim).stims).toBe(2);
  });

  test.each(['inside', 'outside'])('after a death with another cause, %s the bay', (where) => {
    const r = running();
    const { bounds, entrance } = must(r.sim.provingBay);
    if (where === 'outside') placePlayer(r.sim, bounds.minX - 1.5, bounds.maxZ - 1);
    for (let i = 0; i < 12 && trialOf(r.sim); i++) {
      hurtPlayer(r.sim, 5000, 0, 0, 0, null);
      player(r.sim).set(Player, { ...playerRec(r.sim), iframes: 0 });
      step(r.sim, actions());
    }
    expect(runState(r.sim).flow).toBe('playing');
    expect(runState(r.sim).deaths).toBe(0);
    expect(playerPos(r.sim)).toEqual(entrance);
    expectReturned(r);
  });

  test('after changing the chassis or the targets', () => {
    const a = running();
    setActiveChassisProfile(a.sim, 'optic_marksman');
    step(a.sim, actions());
    expectReturned(a);
    const b = running();
    step(b.sim, actions({ commands: [{ type: 'proving_mode', mode: 'armored_elite' }] }));
    expectReturned(b);
    expect(must(b.sim.provingBay).mode).toBe('armored_elite');
  });

  test('to the lower maximum when gear came off during the trial', () => {
    const r = running();
    const h = must(player(r.sim).get(Health));
    must(must(trialOf(r.sim)).loan).hp = h.max + 50;
    step(r.sim, actions({ commands: [LEAVE] }));
    expect(hpOf(player(r.sim))).toBe(h.max);
  });
});

test('an empty belt can still inject during a trial, and stays empty', () => {
  const r = running(0);
  player(r.sim).set(Health, { hp: 10, max: must(player(r.sim).get(Health)).max });
  step(r.sim, actions({ commands: [{ type: 'useStim' }] }));
  expect(r.sim.p.stimSteps).toBeGreaterThan(0);
  expect(hpOf(player(r.sim))).toBeGreaterThan(10);
  expect(inv(r.sim).stims).toBe(0);
  step(r.sim, actions({ commands: [LEAVE] }));
  expectReturned(r);
  step(r.sim, actions({ commands: [{ type: 'useStim' }] }));
  expect(r.sim.p.stimSteps).toBe(59);
});

test('the target setup of before comes back after the trial', () => {
  const sim = makeSim({ scene: 'hub', seed: 7 });
  step(sim, actions({ commands: [{ type: 'proving_mode', mode: 'three_pack_cluster' }, START] }));
  const { center } = must(sim.provingBay);
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  step(sim, actions());
  expect(must(sim.provingBay).targets).toHaveLength(1);
  step(sim, actions({ commands: [LEAVE] }));
  expect(must(sim.provingBay).mode).toBe('three_pack_cluster');
});

test('only Outpost-04 offers a trial, and waiting for the hero borrows nothing', () => {
  const far = makeSim({ scene: 'hub', depth: 1, seed: 7 });
  step(far, actions({ commands: [START] }));
  expect(must(far.provingBay).trial ?? null).toBeNull();
  const sim = makeSim({ scene: 'hub', seed: 7 });
  player(sim).set(Health, { hp: 23, max: must(player(sim).get(Health)).max });
  for (let i = 0; i < 300; i++) step(sim, actions(i === 0 ? { commands: [START] } : {}));
  expect(trialOf(sim)).toMatchObject({ phase: 'waiting', loan: null });
  expect(hpOf(player(sim))).toBe(24);
});

describe('saving', () => {
  test('in the middle of a trial writes the same file as before it, and loads without a trial', () => {
    const r = running();
    for (let i = 0; i < 1200 && !(trialOf(r.sim)?.room === 1 && trialOf(r.sim)?.phase === 'live'); i++)
      step(r.sim, pilotTrial(r.sim));
    expect(trialOf(r.sim)?.phase).toBe('live');
    const file = JSON.parse(JSON.stringify(toSave(r.sim)));
    expect(file).toEqual(JSON.parse(JSON.stringify(r.saved)));
    const loaded = makeSim({ scene: 'hub', seed: 7, save: must(parseSave(file)) });
    expect(trialOf(loaded) ?? null).toBeNull();
    expect(inv(loaded).stims).toBe(2);
    expect(hpOf(player(loaded))).toBe(must(player(loaded).get(Health)).max);
  });

  test('keeps the finished trials through a round trip', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    sim.provingTrials = ['arc_technician', 'optic_marksman'];
    const loaded = makeSim({ save: must(parseSave(JSON.parse(JSON.stringify(toSave(sim))))) });
    expect(loaded.provingTrials).toEqual(['arc_technician', 'optic_marksman']);
  });

  test('an old save has none, and a damaged list falls back without losing the character', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    const old = JSON.parse(JSON.stringify(toSave(sim)));
    expect(old).not.toHaveProperty('provingTrials');
    expect(makeSim({ save: must(parseSave(old)) }).provingTrials).toBeUndefined();
    for (const damaged of ['yes', 7, null, { a: 1 }, [null, 'nobody', 4]]) {
      const save = must(parseSave({ ...old, provingTrials: damaged }));
      expect(makeSim({ save }).provingTrials ?? []).toEqual([]);
    }
    const mixed = must(parseSave({ ...old, provingTrials: ['nobody', TRIAL_IDS[0], TRIAL_IDS[0]] }));
    expect(makeSim({ save: mixed }).provingTrials).toEqual([TRIAL_IDS[0]]);
    expect(salvageSave({ ...old, provingTrials: 'yes' })).not.toBeNull();
  });
});
