import { describe, expect, test } from 'vitest';
import {
  applyDebugCommand,
  describeDebugCommand,
  godStep,
  isDebugCommand,
} from '../../../src/sim/debugSandbox';
import { MAX_STIMS } from '../../../src/sim/items/types';
import { grantXp, xpForLevel } from '../../../src/sim/systems/rating';
import type { DebugCommand } from '../../../src/sim/world/actions';
import { Drop, Enemy, Health, PaintGrid, Player, Run } from '../../../src/sim/world/traits';
import { actions, inv, must, player, refSim, run, runState } from './helpers';

describe('debugSandbox', () => {
  test('isDebugCommand recognizes all debug commands and rejects gameplay commands', () => {
    const debugCmds: DebugCommand[] = [
      { type: 'spawn_enemy', kind: 'standin' },
      { type: 'clear_enemies' },
      { type: 'spawn_item', tier: 3 },
      { type: 'grant_currencies', scrip: 10 },
      { type: 'level_up', levels: 1 },
      { type: 'meters', reset: true },
      { type: 'full_heal' },
      { type: 'open_exit' },
      { type: 'paint_burst', count: 4 },
      { type: 'deploy_scene', scene: 'foundry' },
    ];
    for (const cmd of debugCmds) {
      expect(isDebugCommand(cmd)).toBe(true);
    }

    expect(isDebugCommand({ type: 'travel', to: 'hub' })).toBe(false);
    expect(isDebugCommand({ type: 'god_mode', on: true })).toBe(false);
    expect(isDebugCommand({ type: 'useStim' })).toBe(false);
  });

  test('describeDebugCommand formats every variant without mutating sim state', () => {
    const sim = refSim(7);
    const scripBefore = inv(sim).currencies.scrip;
    const levelBefore = runState(sim).level;

    expect(describeDebugCommand(sim, { type: 'spawn_enemy', kind: 'drone', count: 50, elite: true })).toBe(
      'Summoned 30x ELITE DRONE',
    );
    expect(describeDebugCommand(sim, { type: 'spawn_enemy', kind: 'standin', count: 0 })).toBe(
      'Summoned 1x STANDIN',
    );
    expect(describeDebugCommand(sim, { type: 'clear_enemies' })).toBe('Cleared 0 enemies');
    expect(describeDebugCommand(sim, { type: 'spawn_item', tier: 4, equip: true })).toBe(
      'Equipped a T4 item',
    );
    expect(describeDebugCommand(sim, { type: 'spawn_item', tier: 2, equip: false })).toBe(
      'Dropped a T2 item',
    );
    expect(
      describeDebugCommand(sim, { type: 'grant_currencies', scrip: 100, tape: 5, redactions: 1 }),
    ).toContain(`S:${scripBefore + 100}`);
    expect(describeDebugCommand(sim, { type: 'level_up', levels: 3 })).toBe(
      `Leveled up to LVL ${levelBefore + 3}`,
    );
    expect(describeDebugCommand(sim, { type: 'meters', reset: true })).toBe(
      'Reset Compliance & Friction to 0',
    );
    expect(describeDebugCommand(sim, { type: 'meters', complianceDelta: 150, frictionDelta: -20 })).toBe(
      'Meters -> Compliance 100, Friction 0',
    );
    expect(describeDebugCommand(sim, { type: 'full_heal' })).toBe('Health, energy and injector restored');
    expect(describeDebugCommand(sim, { type: 'open_exit' })).toBe('Exit portal unlocked');
    expect(describeDebugCommand(sim, { type: 'paint_burst', count: 8 })).toBe(
      'Triggered 8x expressionist paint bursts',
    );
    expect(describeDebugCommand(sim, { type: 'deploy_scene', scene: 'foundry' })).toBe('Deployed to FOUNDRY');

    // No side effects from describeDebugCommand
    expect(inv(sim).currencies.scrip).toBe(scripBefore);
    expect(runState(sim).level).toBe(levelBefore);
    expect(sim.world.query(Enemy).length).toBe(0);
  });

  test('applyDebugCommand executes spawn_enemy, clear_enemies, spawn_item, currencies, level_up, meters, heal, exit, paint, and deploy', () => {
    const sim = refSim(13);

    // spawn_enemy clamps count to 30 and sets elite flag
    const spawnMsg = applyDebugCommand(sim, { type: 'spawn_enemy', kind: 'standin', count: 3, elite: true });
    expect(spawnMsg).toBe('Summoned 3x ELITE STANDIN');
    const enemies = sim.world.query(Enemy);
    expect(enemies.length).toBe(3);
    for (const e of enemies) {
      expect(must(e.get(Enemy)).elite).toBe(true);
    }

    // clear_enemies removes all enemies and resets guards
    sim.guards = 3;
    const clearMsg = applyDebugCommand(sim, { type: 'clear_enemies' });
    expect(clearMsg).toBe('Cleared 3 enemies');
    expect(sim.world.query(Enemy).length).toBe(0);
    expect(sim.enemyExtra.size).toBe(0);
    expect(sim.guards).toBe(0);

    // spawn_item (equip) equips weapon and updates player weaponClass
    const eqMsg = applyDebugCommand(sim, {
      type: 'spawn_item',
      tier: 5,
      weaponClass: 'baton',
      equip: true,
    });
    expect(eqMsg).toMatch(/^Equipped T5 /);
    expect(must(player(sim).get(Player)).weaponClass).toBe('baton');

    // spawn_item (drop) spawns a Drop entity on the floor
    const dropsBefore = sim.world.query(Drop).length;
    const dropMsg = applyDebugCommand(sim, { type: 'spawn_item', tier: 3, equip: false });
    expect(dropMsg).toMatch(/^Dropped T3 /);
    expect(sim.world.query(Drop).length).toBe(dropsBefore + 1);

    // grant_currencies updates wallet and clamps stims to MAX_STIMS
    const sBefore = inv(sim).currencies.scrip;
    applyDebugCommand(sim, {
      type: 'grant_currencies',
      scrip: 250,
      tape: 12,
      redactions: 3,
      stims: 99,
    });
    expect(inv(sim).currencies.scrip).toBe(sBefore + 250);
    expect(inv(sim).currencies.tape).toBeGreaterThanOrEqual(12);
    expect(inv(sim).currencies.redactions).toBeGreaterThanOrEqual(3);
    expect(inv(sim).stims).toBe(MAX_STIMS);

    // level_up advances run level
    const lvlBefore = runState(sim).level;
    const lvlMsg = applyDebugCommand(sim, { type: 'level_up', levels: 1 });
    expect(runState(sim).level).toBe(lvlBefore + 1);
    expect(lvlMsg).toMatch(/^Leveled up to LVL \d+/);

    // meters clamps deltas to 0..100 and reset zeroes both
    const metersMsg = applyDebugCommand(sim, {
      type: 'meters',
      complianceDelta: 120,
      frictionDelta: 45,
    });
    expect(metersMsg).toBe('Meters -> Compliance 100, Friction 45');
    const resetMsg = applyDebugCommand(sim, { type: 'meters', reset: true });
    expect(resetMsg).toBe('Reset Compliance & Friction to 0');

    // full_heal restores hp, energy, state, and stims
    const pe = player(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: 10, max: h.max });
    const p = must(pe.get(Player));
    pe.set(Player, { ...p, energy: 5, state: 'hit', stateSteps: 4 });
    inv(sim).stimCooldown = 750;
    const healMsg = applyDebugCommand(sim, { type: 'full_heal' });
    expect(healMsg).toBe('Health, energy and injector restored');
    expect(must(pe.get(Health)).hp).toBe(h.max);
    expect(must(pe.get(Player)).energy).toBe(p.energyMax);
    expect(must(pe.get(Player)).state).toBe('idle');
    expect(inv(sim).stimCooldown).toBeUndefined();

    // open_exit clears guard count and returns confirmation
    sim.guards = 2;
    sim.world.set(Run, { exitOpen: false });
    const exitMsg = applyDebugCommand(sim, { type: 'open_exit' });
    expect(sim.guards).toBe(0);
    expect(exitMsg).toBe('Exit portal unlocked');
    expect(runState(sim).exitOpen).toBe(true);

    // paint_burst paints floor cells
    const grid = must(sim.world.get(PaintGrid));
    const paintedBefore = grid.cells.filter((c) => c !== 0).length;
    applyDebugCommand(sim, { type: 'paint_burst', count: 5 });
    const paintedAfter = grid.cells.filter((c) => c !== 0).length;
    expect(paintedAfter).toBeGreaterThan(paintedBefore);

    // deploy_scene transitions level to target scene
    const deployMsg = applyDebugCommand(sim, { type: 'deploy_scene', scene: 'foundry' });
    expect(deployMsg).toBe('Deployed to FOUNDRY');
    expect(sim.level.theme).toBe('foundry');
  });

  test('godStep restores hp and energy only when god mode is enabled and player is alive', () => {
    const sim = refSim(7);
    const pe = player(sim);
    const maxHp = must(pe.get(Health)).max;
    const maxEnergy = must(pe.get(Player)).energyMax;

    // God mode off: no change
    sim.god = false;
    pe.set(Health, { hp: 20, max: maxHp });
    pe.set(Player, { ...must(pe.get(Player)), energy: 10 });
    godStep(sim);
    expect(must(pe.get(Health)).hp).toBe(20);
    expect(must(pe.get(Player)).energy).toBe(10);

    // God mode on while alive: restores both hp and energy
    sim.god = true;
    godStep(sim);
    expect(must(pe.get(Health)).hp).toBe(maxHp);
    expect(must(pe.get(Player)).energy).toBe(maxEnergy);

    // God mode on when already dead (hp === 0): does not resurrect hp, still tops up energy
    pe.set(Health, { hp: 0, max: maxHp });
    pe.set(Player, { ...must(pe.get(Player)), energy: 0 });
    godStep(sim);
    expect(must(pe.get(Health)).hp).toBe(0);
    expect(must(pe.get(Player)).energy).toBe(maxEnergy);
  });
});

test('sandbox grants each new XP threshold, preserves progress and stops at the campaign cap', () => {
  const sim = refSim();
  grantXp(sim, 31);
  expect(applyDebugCommand(sim, { type: 'level_up', levels: 3 })).toContain('LVL 4 ');
  expect(runState(sim)).toMatchObject({ level: 4, xp: 31, xpNext: xpForLevel(4) });
  const command = { type: 'level_up', levels: 100 } as const;
  expect(describeDebugCommand(sim, command)).toBe('Leveled up to LVL 30');
  expect(applyDebugCommand(sim, command)).toContain('LVL 30 ');
  expect(runState(sim)).toMatchObject({ level: 30, xp: 0 });
  expect(applyDebugCommand(sim, command)).toContain('LVL 30 ');
  expect(runState(sim)).toMatchObject({ level: 30, xp: 0 });
});

test.each([0, -2, 1.8, Number.NaN, Number.POSITIVE_INFINITY])(
  'sandbox normalizes %s to a single level',
  (levels) => {
    const sim = refSim();
    const cmd = { type: 'level_up', levels } as const;
    expect(describeDebugCommand(sim, cmd)).toBe('Leveled up to LVL 2');
    applyDebugCommand(sim, cmd);
    expect(runState(sim).level).toBe(2);
  },
);

test('spawning a pack keeps the current player sheet and preserves earlier invalidations', () => {
  const sim = refSim();
  run(sim, actions(), 1);
  const stats = sim.p.stats;
  const spawn = { type: 'spawn_enemy', kind: 'standin', count: 8 } as const;
  run(sim, actions({ commands: [spawn] }), 1);
  expect(sim.p.stats).toBe(stats);
  run(sim, actions({ commands: [{ type: 'level_up', levels: 1 }, spawn] }), 1);
  expect(sim.p.stats).not.toBe(stats);
});
