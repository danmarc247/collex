import { describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import {
  computeDeathPenalty,
  deploySector1Zone,
  descendSector1Floor,
  getSector1FloorDescent,
  getSector1Progress,
  respawn,
} from '../../../src/sim/systems/flow';
import { Enemy, Position, Run } from '../../../src/sim/traits';
import { inv, makeSim, runState } from './helpers';

function killPlayer(sim: ReturnType<typeof makeSim>): void {
  hurtPlayer(sim, 1e6, 0, 0, 0, null);
  if (runState(sim).flow !== 'dead') {
    // The second one as a tick: cheating death was a heavy hit and gives a grace period.
    hurtPlayer(sim, 1e6, 0, 0, 0, null, { tick: true });
  }
  expect(runState(sim).flow).toBe('dead');
}

function setLevelAndXp(sim: ReturnType<typeof makeSim>, level: number, xp: number): void {
  const r = runState(sim);
  r.level = level;
  r.xp = xp;
  sim.world.set(Run, r);
}

describe('computeDeathPenalty (pure curve)', () => {
  test.each([1, 10, 19])('unit level %i has 0% Scrip loss and 0% XP loss', (level) => {
    expect(computeDeathPenalty(level, 0, 0)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(level, 103, 500)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(level, 9999, 12345)).toEqual({ scripLost: 0, xpLost: 0 });
  });

  test.each([20, 25, 29])('unit level %i has 10% Scrip loss (rounded down) and 0% XP loss', (level) => {
    expect(computeDeathPenalty(level, 0, 500)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(level, 9, 500)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(level, 10, 500)).toEqual({ scripLost: 1, xpLost: 0 });
    expect(computeDeathPenalty(level, 103, 999)).toEqual({ scripLost: 10, xpLost: 0 });
    expect(computeDeathPenalty(level, 1234, 420)).toEqual({ scripLost: 123, xpLost: 0 });
  });

  test('unit level 30 has 10% Scrip loss and 5% current-level XP loss (rounded down, clamped >= 0)', () => {
    expect(computeDeathPenalty(30, 0, 0)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(30, 9, 19)).toEqual({ scripLost: 0, xpLost: 0 });
    expect(computeDeathPenalty(30, 10, 20)).toEqual({ scripLost: 1, xpLost: 1 });
    expect(computeDeathPenalty(30, 103, 459)).toEqual({ scripLost: 10, xpLost: 22 });
    expect(computeDeathPenalty(30, 1000, 2000)).toEqual({ scripLost: 100, xpLost: 100 });
    expect(computeDeathPenalty(30, -50, -100)).toEqual({ scripLost: 0, xpLost: 0 });
  });
});

describe('respawn(sim) level-gated death penalty integration', () => {
  test.each([1, 10, 19])('Lv %i respawn keeps 100% Scrip and 100% XP', (level) => {
    const sim = makeSim({ scene: 'tenement' });
    setLevelAndXp(sim, level, 345);
    inv(sim).currencies.scrip = 103;

    killPlayer(sim);
    expect(respawn(sim)).toBe(true);

    expect(inv(sim).currencies.scrip).toBe(103);
    expect(runState(sim).xp).toBe(345);
    expect(runState(sim).level).toBe(level);
    expect(runState(sim).deaths).toBe(1);
    expect(runState(sim).scene).toBe('hub');
  });

  test('Lv 1–19 death in Sector 1 still resets active floor checkpoint to Floor 1 while keeping 0% Scrip/XP loss', () => {
    const sim = makeSim({ scene: 'hub', seed: 101 });
    setLevelAndXp(sim, 10, 250);
    inv(sim).currencies.scrip = 500;

    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    for (const e of [...sim.world.query(Enemy)]) {
      damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    }
    step(sim, noActions());
    const pe = sim.player;
    if (!pe) throw new Error('missing player');
    pe.set(Position, { x: sim.level.exit.x, z: sim.level.exit.z });
    expect(descendSector1Floor(sim).ok).toBe(true);
    expect(getSector1FloorDescent(sim)?.currentFloor).toBe(2);

    const levelBeforeDeath = runState(sim).level;
    const xpBeforeDeath = runState(sim).xp;
    expect(levelBeforeDeath).toBeLessThan(20);

    killPlayer(sim);
    expect(respawn(sim)).toBe(true);

    expect(inv(sim).currencies.scrip).toBe(500);
    expect(runState(sim).xp).toBe(xpBeforeDeath);
    expect(runState(sim).level).toBe(levelBeforeDeath);
    expect(getSector1Progress(sim).floorCheckpoints.corroded_noir).toBe(1);
  });

  test.each([20, 25, 29])('Lv %i respawn deducts 10% Scrip (floor) and 0% XP', (level) => {
    const sim = makeSim({ scene: 'tenement' });
    setLevelAndXp(sim, level, 880);
    inv(sim).currencies.scrip = 103;

    killPlayer(sim);
    expect(respawn(sim)).toBe(true);

    expect(inv(sim).currencies.scrip).toBe(93);
    expect(runState(sim).xp).toBe(880);
    expect(runState(sim).level).toBe(level);
  });

  test('Lv 30 respawn deducts 10% Scrip and 5% current-level XP, clamped >= 0 and never de-levels', () => {
    const sim = makeSim({ scene: 'tenement' });
    setLevelAndXp(sim, 30, 459);
    inv(sim).currencies.scrip = 103;

    killPlayer(sim);
    expect(respawn(sim)).toBe(true);

    expect(inv(sim).currencies.scrip).toBe(93);
    expect(runState(sim).xp).toBe(437);
    expect(runState(sim).level).toBe(30);

    // Dying at Lv 30 with 0 XP and 5 Scrip clamps at 0 and never de-levels below Lv 30
    setLevelAndXp(sim, 30, 0);
    inv(sim).currencies.scrip = 5;
    killPlayer(sim);
    expect(respawn(sim)).toBe(true);

    expect(inv(sim).currencies.scrip).toBe(5);
    expect(runState(sim).xp).toBe(0);
    expect(runState(sim).level).toBe(30);
  });
});
