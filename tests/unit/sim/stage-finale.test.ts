import { describe, expect, test } from 'vitest';
import { HANGAR } from '../../../src/sim/level/hangar';
import { step } from '../../../src/sim/step';
import { killEnemy } from '../../../src/sim/systems/combat';
import { Corpse, Enemy, Facing, Health, Interlocutor, Position } from '../../../src/sim/traits';
import { ENEMY, INTERLOCUTOR, STAGE } from '../../../src/sim/tuning';
import { actions, hpOf, makeSim, must, ofType, placePlayer, player, run, spawn } from './helpers';

const states = (sim: ReturnType<typeof makeSim>) =>
  sim.world.query(Enemy).map((e) => must(e.get(Enemy)).state);

describe('Hangar-00 finale staging (story-four-acts 6.8)', () => {
  test('The Interlocutor sits on the chair, cannot be attacked and speaks before the cue', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    const log = run(sim, actions(), STAGE.cueSteps + 1);
    const seats = sim.world.query(Interlocutor, Position, Facing);
    expect(seats).toHaveLength(1);
    const p = must(seats[0]?.get(Position));
    expect(p).toEqual({ x: HANGAR.chair.x + 0.5, z: HANGAR.chair.y + 0.5 });
    // Not an enemy: twelve actors only, and nothing to hit or wake.
    expect(seats[0]?.has(Enemy)).toBe(false);
    expect(sim.world.query(Enemy)).toHaveLength(12);
    expect(must(seats[0]?.get(Facing)).angle).toBeGreaterThan(0);
    const barks = ofType(log, 'bark');
    const spoken = barks.filter((b) => b.ev.speaker === 'interlocutor');
    expect(spoken.slice(0, INTERLOCUTOR.lines.length).map((b) => [b.tick, b.ev.line])).toEqual(
      INTERLOCUTOR.lines.map((l) => [l.at, l.line]),
    );
    expect(INTERLOCUTOR.lines.every((l) => l.at < STAGE.cueSteps)).toBe(true);
    expect(spoken.at(-1)?.ev.line).toBe('Roll the tape!');
    expect(spoken.at(-1)?.tick).toBe(STAGE.cueSteps);
  });

  test('The Interlocutor is gone outside the hangar', () => {
    const sim = makeSim({ seed: 7 });
    run(sim, actions(), 120);
    expect(sim.world.query(Interlocutor)).toHaveLength(0);
  });

  test('Slain actors in the hangar lie flat and stay, with no foam', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    run(sim, actions(), 5);
    const [victim] = sim.world.query(Enemy);
    killEnemy(sim, must(victim), false);
    expect(must(victim?.get(Corpse)).flat).toBe(false);
    const log = run(sim, actions(), ENEMY.corpseSteps + 400);
    const c = must(victim?.get(Corpse));
    expect(c.flat).toBe(true);
    expect(c.steps).toBeGreaterThan(0);
    expect(sim.world.has(must(victim))).toBe(true);
    expect(ofType(log, 'foam')).toHaveLength(0);
  });

  test('Slain enemies outside the hangar are not flat and still dissolve', () => {
    const sim = makeSim({ seed: 7, scene: 'reference' });
    const e = spawn(sim, 'standin', 6, 6);
    killEnemy(sim, e, false);
    run(sim, actions(), 2);
    expect(must(e.get(Corpse)).flat).toBe(false);
    const log = run(sim, actions(), ENEMY.corpseSteps + 5);
    expect(ofType(log, 'foam')).toHaveLength(1);
  });

  test('Standing still among the actors is survivable: they lower their weapons and stop attacking', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    placePlayer(sim, HANGAR.chair.x + 0.5, HANGAR.chair.y + 2.5);
    const start = hpOf(player(sim));
    run(sim, actions(), STAGE.cueSteps + STAGE.holdSteps + 30);
    expect(states(sim).every((s) => s === 'idle')).toBe(true);
    const held = hpOf(player(sim));
    expect(held).toBeGreaterThan(start * 0.6);
    // From here on nothing hurts: the whole quiet window and the collapse.
    const log = run(sim, actions(), STAGE.quietSteps + 120);
    expect(hpOf(player(sim))).toBe(held);
    expect(ofType(log, 'collapse')).toHaveLength(1);
    expect(sim.world.query(Health).length).toBeGreaterThan(0);
  });

  test('The ease: from the ease step on no new attack starts and wind-ups are cancelled', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    placePlayer(sim, HANGAR.chair.x + 0.5, HANGAR.chair.y + 2.5);
    run(sim, actions(), STAGE.cueSteps + STAGE.easeSteps + 1);
    expect(states(sim).includes('windup')).toBe(false);
    for (let i = 0; i < STAGE.holdSteps - STAGE.easeSteps - 2; i++) {
      step(sim, actions());
      expect(states(sim).includes('windup')).toBe(false);
    }
  });

  test('The hold: the Interlocutor adds a line when the actors lower their props, and an attack lifts it', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    const log = run(sim, actions(), STAGE.cueSteps + STAGE.holdSteps + 2);
    expect(ofType(log, 'bark').some((b) => b.ev.line === INTERLOCUTOR.hold)).toBe(true);
    expect(ofType(log, 'bark').find((b) => b.ev.line === INTERLOCUTOR.hold)?.tick).toBe(
      STAGE.cueSteps + STAGE.holdSteps,
    );
    expect(sim.stage.quiet).toBe(STAGE.holdSteps + 2);
  });

  test('Actors that woke early wait for the cue', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    placePlayer(sim, HANGAR.chair.x + 0.5, HANGAR.chair.y + 2.5);
    run(sim, actions(), STAGE.cueSteps - 5);
    expect(states(sim).every((s) => s === 'idle')).toBe(true);
  });
});
