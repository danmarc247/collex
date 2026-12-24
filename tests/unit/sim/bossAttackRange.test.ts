import { expect, test } from 'vitest';
import { type BossPatternId, createBossAttackInstance } from '../../../src/sim/enemies/bossChoreography';
import { prepareMarkedAttacks } from '../../../src/sim/systems/attackTurns';
import { bossCanReach, bossMarkNear } from '../../../src/sim/systems/bossAttackRange';
import { registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { Enemy } from '../../../src/sim/world/traits';
import { must, refSim, spawn } from './helpers';

function canStartThird(distance: number, pattern?: BossPatternId, awake = true) {
  const sim = refSim();
  const boss = spawn(sim, 'understudy', distance, 0, { awake });
  const state = registerLiveBoss(sim, boss, { zoneId: 'corroded_noir' });
  if (pattern)
    state.activeAttackTelegraph = {
      kind: 'boss_attack',
      entity: boss,
      zoneId: state.zoneId,
      phase: 1,
      active: true,
      progress: 0,
      attack: createBossAttackInstance(pattern, 1, 7, 1, distance, 0, 0, 0),
    };
  const escorts = [1, 2].map((x) => {
    const e = spawn(sim, 'standin', x, 0, { awake: true });
    e.set(Enemy, { ...must(e.get(Enemy)), state: 'windup' });
    return e;
  });
  const list = [boss, ...escorts];
  const marked = prepareMarkedAttacks(sim, list, list.length, { x: 0, z: 0, r: 0.4 }, [], 100);
  marked.offer(7, false, 0);
  return marked.take(7, false);
}

test('an awake boss reserves its place at eight metres, a sleeping one does not', () => {
  expect(canStartThird(8)).toBe(false);
  expect(canStartThird(8, undefined, false)).toBe(true);
});

test('the phase one lance can reach from outside eight metres, including between attacks', () => {
  expect(canStartThird(12, 'piercing_lance')).toBe(false);
  expect(canStartThird(12)).toBe(false);
  expect(canStartThird(18.6)).toBe(false);
  expect(canStartThird(18.9)).toBe(true);
  expect(canStartThird(30)).toBe(true);
});

test('a remote sweep outside the combat area neither occupies a place nor restarts the attack gap', () => {
  expect(canStartThird(30, 'cleave_sweep')).toBe(true);
});

test('the Sovereign laser counts along its full swept line but not past its ends', () => {
  const sim = refSim();
  const boss = spawn(sim, 'understudy', 0, 0, { awake: true });
  const state = registerLiveBoss(sim, boss, { external: true });
  const attack = {
    ...createBossAttackInstance('piercing_lance', 1, 7, 1, -20, 0, 20, 0),
    rangeMeters: 40,
    widthMeters: 1,
    segments: [],
  };
  const mark = {
    kind: 'boss_attack',
    entity: boss,
    zoneId: state.zoneId,
    phase: 1,
    active: true,
    progress: 0,
    attack,
  } as const;
  expect(bossMarkNear(mark, 0, 8.4)).toBe(true);
  expect(bossMarkNear(mark, 0, 8.6)).toBe(false);
  expect(bossMarkNear(mark, 29, 0)).toBe(false);
  expect(bossCanReach(state, 20)).toBe(true);
  expect(bossCanReach(state, 21)).toBe(false);
});
test.each(['sodium_lightbox', 'triptych_monolith', 'white_void', 'synaptic_cortex'])(
  '%s uses its own phase range',
  (zoneId) => {
    const sim = refSim();
    const boss = spawn(sim, 'understudy', 0, 0, { awake: true });
    const state = registerLiveBoss(sim, boss, { zoneId });
    expect(state.zoneKnown).toBe(true);
    expect(bossCanReach(state, 1)).toBe(true);
    expect(bossCanReach(state, 50)).toBe(false);
  },
);

test('two worlds can schedule attacks on the same tick without sharing offers or cooldowns', () => {
  const first = refSim();
  const second = refSim();
  const a = prepareMarkedAttacks(first, [], 0, null, [], 100);
  a.offer(7, false, 0);
  const b = prepareMarkedAttacks(second, [], 0, null, [], 100);
  b.offer(8, false, 0);
  expect(a.take(7, false)).toBe(true);
  expect(b.take(8, false)).toBe(true);
  expect(prepareMarkedAttacks(first, [], 0, null, [], 101)).toBe(a);
  a.offer(7, false, 0);
  expect(a.take(7, false)).toBe(false);
  expect(b.isOpen(100)).toBe(true);
});
