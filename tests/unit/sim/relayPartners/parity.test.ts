/** Two characters, one with an operator on the line: every step of both runs is the same. */
import { afterEach, describe, expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../../src/sim/autoplayBot';
import { toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { PARTNER_IDS, type PartnerId } from '../../../../src/sim/systems/relayPartners';
import { noActions } from '../../../../src/sim/world/actions';
import { Drop, Enemy, Health, Position, Run, Velocity } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { descend, enemiesOf, killAll, summonBoss } from '../../fixtures/campaignRun';
import { must, player } from '../helpers';
import { callOf, choose, closeAll, deploy, start } from './stage';

afterEach(closeAll);
const ZONE = 'splintered_web';
const STEPS = 2400;

/** All a run is made of: every enemy with its place, path and health, the hero, the pay and the events. */
function worldOf(sim: SimInternal): string {
  const enemies = [...sim.world.query(Enemy, Position, Health)].map((e) => [
    Number(e),
    e.get(Enemy),
    e.get(Position),
    e.get(Velocity),
    e.get(Health),
    sim.enemyExtra.get(e)?.warn,
  ]);
  const drops = [...sim.world.query(Drop, Position)].map((e) => [e.get(Drop), e.get(Position)]);
  const hero = player(sim);
  return JSON.stringify([
    enemies,
    drops,
    hero.get(Position),
    hero.get(Health),
    sim.world.get(Run),
    sim.events,
    sim.nav.target,
    sim.nav.pursuit?.target,
  ]);
}

function begin(operator: PartnerId | null): SimInternal {
  const sim = start(saveAt(4, { cleared: 3, level: 27, loadout: { weapon: 'rifle', tier: 4 } }));
  choose(sim, operator);
  deploy(sim, ZONE);
  return sim;
}

/** Plays with the bot, whose input depends only on the world, and notes every step. */
function play(operator: PartnerId | null) {
  const sim = begin(operator);
  const bot = createAutoplayBotState();
  const states: string[] = [];
  const calls: string[] = [];
  for (let i = 0; i < STEPS; i++) {
    step(sim, stepAutoplayBot(sim, bot));
    states.push(worldOf(sim));
    calls.push(JSON.stringify(callOf(sim)));
  }
  const { relayPartners: _, ...save } = toSave(sim) as ReturnType<typeof toSave> & {
    relayPartners?: unknown;
  };
  // Entity ids carry the number of their world: free it, so that the next run gets the same one.
  closeAll();
  return { states, calls, save: JSON.stringify(save) };
}

function expectSameRun(a: ReturnType<typeof play>, b: ReturnType<typeof play>): void {
  const split = a.states.findIndex((state, i) => state !== b.states[i]);
  expect(split, 'first step that differs').toBe(-1);
  expect(a.save).toBe(b.save);
}

describe('with and without a partner', () => {
  test('the same seed and input give the same enemies, paths, health, XP and items in every step', () => {
    const solo = play(null);
    expect(solo.calls.every((call) => call === 'null')).toBe(true);
    for (const operator of PARTNER_IDS) expectSameRun(play(operator), solo);
  }, 120_000);

  test('a run with a partner repeats itself, calls included', () => {
    const first = play('kroll');
    const second = play('kroll');
    expectSameRun(first, second);
    expect(first.calls).toEqual(second.calls);
    expect(first.calls.some((call) => call !== 'null')).toBe(true);
  }, 120_000);

  // Scenario: Recruiting an operator and then playing solo
  test('a whole zone with an operator and then solo: both finish, with equal health and payout', () => {
    const clear = (operator: PartnerId | null) => {
      const sim = begin(operator);
      const health: number[] = [];
      const note = () => health.push(...enemiesOf(sim).map((e) => must(e.get(Health)).max));
      for (let floor = 1; floor < 3; floor++) {
        note();
        killAll(sim);
        step(sim, noActions());
        descend(sim);
      }
      note();
      const boss = summonBoss(sim);
      health.push(must(boss.get(Health)).max);
      killAll(sim, [boss]);
      step(sim, noActions());
      const run = must(sim.world.get(Run));
      const drops = [...sim.world.query(Drop)].map((e) => JSON.stringify(e.get(Drop)));
      closeAll();
      return { health, level: run.level, xp: run.xp, kills: run.kills, open: run.exitOpen, drops };
    };
    const solo = clear(null);
    expect(solo.open).toBe(true);
    expect(solo.health.length).toBeGreaterThan(400);
    for (const operator of PARTNER_IDS) expect(clear(operator), operator).toEqual(solo);
  }, 60_000);
});
