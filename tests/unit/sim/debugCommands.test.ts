import { describe, expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { HIT_LIMITS } from '../../../src/sim/systems/hitLimits';
import type { Command } from '../../../src/sim/world/actions';
import { Enemy, Health, Player } from '../../../src/sim/world/traits';
import { actions, inv, must, player, refSim, runState } from './helpers';

/** A debug session as the Debug & Sandbox Console would queue it, one command list per step. */
const SCRIPT: Command[][] = [
  [{ type: 'god_mode', on: true }],
  [{ type: 'spawn_enemy', kind: 'standin', count: 4 }],
  [{ type: 'grant_currencies', scrip: 500, tape: 40, redactions: 2, stims: 3 }],
  [{ type: 'level_up', levels: 2 }],
  [
    { type: 'spawn_item', tier: 4 },
    { type: 'spawn_item', tier: 5, weaponClass: 'baton', equip: true },
  ],
  [{ type: 'paint_burst', count: 6 }],
  [{ type: 'meters', complianceDelta: 30, frictionDelta: 20 }],
  [{ type: 'spawn_enemy', kind: 'drone', elite: true, count: 2 }],
  [{ type: 'open_exit' }],
  [{ type: 'clear_enemies' }],
  [{ type: 'full_heal' }],
  [{ type: 'god_mode', on: false }],
];

function replay(seed: number) {
  const sim = refSim(seed);
  const a = actions();
  const events: string[] = [];
  for (const cmds of SCRIPT) {
    a.commands.push(...cmds.map((c) => ({ ...c })));
    for (let i = 0; i < 20; i++) {
      step(sim, a);
      for (const ev of sim.events) events.push(ev.type);
    }
  }
  return { sim, summary: summarize(sim), events: events.join(',') };
}

describe('Debug actions and god mode are step() commands', () => {
  test('the same debug command list replays to the same state from the same seed', () => {
    const a = replay(11);
    const b = replay(11);
    expect(a.summary).toEqual(b.summary);
    expect(a.events).toBe(b.events);
    expect(inv(a.sim)).toEqual(inv(b.sim));
    expect(runState(a.sim)).toEqual(runState(b.sim));
    // The commands really ran inside step().
    expect(inv(a.sim).currencies.tape).toBeGreaterThanOrEqual(40);
    expect(runState(a.sim).exitOpen).toBe(true);
    expect([...a.sim.world.query(Enemy)].length).toBe(0);
  });

  test('a debug command changes nothing until the next step', () => {
    const sim = refSim();
    const a = actions({ commands: [{ type: 'grant_currencies', scrip: 123 }] });
    const before = inv(sim).currencies.scrip;
    expect(inv(sim).currencies.scrip).toBe(before);
    step(sim, a);
    expect(inv(sim).currencies.scrip).toBe(before + 123);
    expect(a.commands).toHaveLength(0);
  });

  test('god mode keeps the player alive through a lethal hit', () => {
    const sim = refSim();
    step(sim, actions({ commands: [{ type: 'god_mode', on: true }] }));
    const pe = player(sim);
    const max = must(pe.get(Health)).max;
    hurtPlayer(sim, max * 50, 12, 12, 0, null);
    expect(must(pe.get(Health)).hp).toBeGreaterThan(0);
    expect(must(pe.get(Player)).state).not.toBe('dead');
    expect(runState(sim).flow).toBe('playing');
    step(sim, actions());
    expect(must(pe.get(Health)).hp).toBe(max);

    // Control: with god mode off the same hit kills.
    step(sim, actions({ commands: [{ type: 'god_mode', on: false }] }));
    for (let i = 0; i < HIT_LIMITS.graceSteps; i++) step(sim, actions());
    hurtPlayer(sim, max * 50, 12, 12, 0, null);
    expect(runState(sim).flow).toBe('dead');
  });
});

test('queued story meter deltas persist and accumulate before a reset', () => {
  const sim = refSim();
  step(
    sim,
    actions({
      commands: [
        { type: 'meters', frictionDelta: 15, complianceDelta: 80 },
        { type: 'meters', frictionDelta: 3, complianceDelta: 35 },
      ],
    }),
  );
  expect(runState(sim)).toMatchObject({ friction: 18, compliance: 100 });
  step(sim, actions({ commands: [{ type: 'meters', reset: true }] }));
  expect(runState(sim)).toMatchObject({ friction: 0, compliance: 0 });
});
