import { describe, expect, test } from 'vitest';
import type { SceneId } from '../../../src/sim/actions';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { respawn, travel } from '../../../src/sim/systems/flow';
import { Health, Run } from '../../../src/sim/traits';
import { actions, inv, makeSim, must, placePlayer, player, runState } from './helpers';

/** Puts the player on the hub gate, so a travel to a sector is allowed. */
function atGate(sim: ReturnType<typeof makeSim>) {
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
}

/** Kills the player outside a command, as a hit would. */
function die(sim: ReturnType<typeof makeSim>) {
  hurtPlayer(sim, 1e6, 0, 0, 0, null);
  expect(runState(sim).flow).toBe('dead');
}

/** Kills every guard of the room, as the player would by clearing the elite room. */
function killGuards(sim: ReturnType<typeof makeSim>) {
  for (const [e, ex] of [...sim.enemyExtra]) {
    if (ex.guard) damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

describe('travel between scenes', () => {
  test('the gate leads to the stacks at depth 1 when no depth is given', () => {
    const sim = makeSim({ scene: 'hub' });
    atGate(sim);
    step(sim, actions({ commands: [{ type: 'travel', to: 'stacks' }] }));
    expect(runState(sim).scene).toBe('stacks');
    expect(runState(sim).depth).toBe(1);
  });

  test('a travel to the stacks from 5 m away does nothing', () => {
    const sim = makeSim({ scene: 'hub' });
    const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
    placePlayer(sim, gate.x + 5, gate.z);
    step(sim, actions({ commands: [{ type: 'travel', to: 'stacks' }] }));
    expect(runState(sim).scene).toBe('hub');
    expect(sim.events.filter((e) => e.type === 'level')).toHaveLength(0);
  });

  test('travel is refused while the player is dead', () => {
    const sim = makeSim({ scene: 'hub' });
    atGate(sim);
    die(sim);
    expect(travel(sim, 'tenement')).toBe(false);
    expect(runState(sim).scene).toBe('hub');
  });

  test('an open exit leads on only when it is used: interact on the exit station', () => {
    const sim = makeSim({ scene: 'tenement' });
    const exit = sim.level.exit;
    const r = runState(sim);
    expect(r.exitOpen).toBe(false);
    r.exitOpen = true;
    r.nearStation = 'exit';
    sim.world.set(Run, r);
    placePlayer(sim, exit.x, exit.z);
    step(sim, actions({ interact: true }));
    expect(runState(sim).scene).toBe('foundry');
    expect(runState(sim).sectorsCleared).toBe(1);
  });

  test('a sector exit opens and emits exitOpen when its guards are gone', () => {
    const sim = makeSim({ scene: 'tenement' });
    expect(runState(sim).exitOpen).toBe(false);
    killGuards(sim);
    expect(runState(sim).exitOpen).toBe(true);
    expect(sim.events.filter((e) => e.type === 'exitOpen')).toHaveLength(1);
  });
});

describe('what a respawn costs', () => {
  test('respawning with 103 Scrip leaves 83: a fifth, rounded down, is lost', () => {
    const sim = makeSim({ scene: 'tenement' });
    inv(sim).currencies.scrip = 103;
    die(sim);
    expect(respawn(sim)).toBe(true);
    expect(inv(sim).currencies.scrip).toBe(83);
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).deaths).toBe(1);
  });

  test('respawn keeps the bag and resets the kill streak', () => {
    const sim = makeSim({ scene: 'tenement' });
    const r = runState(sim);
    r.streak = 7;
    r.streakSteps = 90;
    sim.world.set(Run, r);
    const bag = inv(sim).items.map((i) => i.id);
    die(sim);
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    expect(inv(sim).items.map((i) => i.id)).toEqual(bag);
    expect(runState(sim).streak).toBe(0);
    expect(runState(sim).streakSteps).toBe(0);
  });

  test('a respawn command while alive is refused and costs nothing', () => {
    const sim = makeSim({ scene: 'tenement' });
    inv(sim).currencies.scrip = 50;
    expect(respawn(sim)).toBe(false);
    expect(inv(sim).currencies.scrip).toBe(50);
    expect(runState(sim).deaths).toBe(0);
  });

  test('a death in a sector returns the run to the hub, alive', () => {
    const sim = makeSim({ scene: 'foundry' as SceneId });
    die(sim);
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).flow).toBe('playing');
    expect(must(player(sim).get(Health)).hp).toBeGreaterThan(0);
  });
});
