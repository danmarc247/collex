import { afterEach, describe, expect, test } from 'vitest';
import { createOperatorDebriefs } from '../../../src/game/contracts/operatorDebriefs';
import {
  buildHubBountiesSnapshot,
  buildTelemetryWallSnapshot,
} from '../../../src/game/contracts/outpostSnapshots';
import { clearedSector1Zones } from '../../../src/game/contracts/telemetryWall';
import { createTelemetryDirtyCheck } from '../../../src/game/hudSync/panelKeys';
import { createSim, destroySim } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { extractSector1Zone } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { clearZone, deployZone, enemiesOf } from '../fixtures/campaignRun';

const ZONE = 'corroded_noir';
const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function start(save?: ExtendedSaveData): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  return sim;
}

function reopen(sim: SimInternal, change: (save: ExtendedSaveData) => void = () => {}): SimInternal {
  const json = JSON.parse(JSON.stringify(toSave(sim)));
  change(json);
  const save = parseSave(json);
  if (!save) throw new Error('save refused');
  return start(save);
}

const wall = (sim: SimInternal) => buildTelemetryWallSnapshot(sim).wall;
const wait = (sim: SimInternal, steps: number) => {
  for (let i = 0; i < steps; i++) step(sim, noActions());
};
const makeRare = (sim: SimInternal, count: number) => {
  const picked = enemiesOf(sim).slice(0, count);
  for (const e of picked) e.set(Enemy, { ...e.get(Enemy), elite: true });
  return picked;
};

// Scenario: Rares and extraction time
describe('record of Sector I on the telemetry wall', () => {
  test('counts the rares killed in the running game and keeps them in the save', () => {
    const sim = start();
    deployZone(sim, ZONE);
    const check = createTelemetryDirtyCheck();
    check.changed(sim, []);
    expect(check.changed(sim, [])).toBe(false);
    const before = wall(sim).raresNeutralized;
    // Red barrels go off beside them, so that they die inside the step.
    for (const e of makeRare(sim, 3)) {
      const at = e.get(Position);
      const hp = e.get(Health);
      if (!at || !hp) throw new Error('no enemy');
      e.set(Health, { ...hp, hp: 1 });
      sim.pendingExplosions.push({ x: at.x, z: at.z });
    }
    step(sim, noActions());
    expect(wall(sim).raresNeutralized).toBe(before + 3);
    expect(check.changed(sim, [])).toBe(true);
    expect(wall(reopen(sim)).raresNeutralized).toBe(before + 3);
  });

  test('logs the shortest finished run, across a reload, and not the time after the boss', () => {
    const sim = start();
    clearZone(sim, ZONE);
    const first = wall(sim).fastestExtractionTicks;
    expect(first).toBeGreaterThan(120);
    wait(sim, 50);
    expect(wall(sim).fastestExtractionTicks).toBe(first);

    extractSector1Zone(sim);
    deployZone(sim, ZONE);
    wait(sim, 200);
    const again = reopen(sim);
    clearZone(again, ZONE);
    expect(wall(again).fastestExtractionTicks).toBe(first);
  });

  test('a run whose beginning no save recorded is not logged', () => {
    const sim = start();
    deployZone(sim, ZONE);
    const old = reopen(sim, (save) => {
      delete save.telemetryWall;
    });
    clearZone(old, ZONE);
    expect(wall(old).fastestExtractionTicks).toBeNull();
    extractSector1Zone(old);
    clearZone(old, ZONE);
    expect(wall(old).fastestExtractionTicks).toBeGreaterThan(120);
  });
});

describe('Outpost I shows Zones, not the number of clears', () => {
  // Scenario: Repeated clears
  test('three clears of the first Zone light one plaque and leave the Vault boss standing', () => {
    const sim = start();
    clearZone(sim, ZONE);
    extractSector1Zone(sim);
    const run = sim.world.get(Run);
    if (!run) throw new Error('no run');
    sim.world.set(Run, { ...run, sectorsCleared: 3 });
    expect(clearedSector1Zones(sim)).toEqual([ZONE]);
    expect(wall(sim).clearedZoneIds).toEqual([ZONE]);
    expect(wall(sim).bossDefeated).toBe(false);
    expect(buildHubBountiesSnapshot(sim).dossier.capstoneBoss.defeated).toBe(false);
    const { pell, kroll } = createOperatorDebriefs()(sim).operators;
    expect(pell.unreadTopics).not.toContain('capstone_requisition_debrief');
    expect(kroll.unreadTopics).not.toContain('sector_01_mid_clearance');
  });

  test('a save without Zone records still shows three', () => {
    const sim = start();
    const run = sim.world.get(Run);
    if (!run) throw new Error('no run');
    sim.world.set(Run, { ...run, sectorsCleared: 3 });
    expect(clearedSector1Zones(sim)).toHaveLength(3);
    expect(wall(sim).bossDefeated).toBe(true);
    expect(buildHubBountiesSnapshot(sim).dossier.capstoneBoss.defeated).toBe(true);
  });
});
