/** The shared Zone rules of Sectors IV and V, beyond what sectorTransitions.test.ts plays through. */
import { describe, expect, test } from 'vitest';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/sectors';
import { step } from '../../../src/sim/step';
import { deployLateZone, getLateFloorDescent } from '../../../src/sim/systems/flow';
import { LATE_ZONES, lateBossLevel, lateZoneLevel } from '../../../src/sim/systems/lateSectorProgress';
import { isFoundryGround } from '../../../src/sim/systems/zones/foundryGround';
import { Enemy, Health, Run } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';
import { actions, invulnerable, makeSim, must, run, runState } from './helpers';

const zones = [...LATE_ZONES.sector4, ...LATE_ZONES.sector5];

describe('Zones of Sectors IV and V', () => {
  test('levels and boss levels follow the campaign table', () => {
    ensureBuiltInSectorsRegistered();
    expect(zones.map((z) => [z.id, z.floors, lateZoneLevel(z), lateBossLevel(z)])).toEqual([
      ['white_void', 3, 19, 22],
      ['schematic_vellum', 4, 21, 24],
      ['frost_monolith', 5, 23, 26],
      ['splintered_web', 3, 24, 27],
      ['astrolabe_abyss', 4, 25, 28],
      ['synaptic_cortex', 5, 26, 29],
    ]);
  });

  test('the Zone boss comes 120 steps after the last enemy, at its level', () => {
    const save = saveAt(3);
    save.sectorProgressById = {
      ...save.sectorProgressById,
      sector4: { ...save.sectorProgressById?.sector4, floorCheckpoints: { white_void: 3 } },
    };
    const sim = makeSim({ scene: 'hub', save });
    expect(deployLateZone(sim, 'white_void')).toEqual({ ok: true, floor: 3 });
    invulnerable(sim);
    for (const e of [...sim.world.query(Enemy, Health)]) e.destroy();
    run(sim, actions(), 119);
    expect([...sim.world.query(Enemy)]).toHaveLength(0);
    run(sim, actions(), 2);
    const [boss] = [...sim.world.query(Enemy)];
    expect(must(must(boss).get(Enemy)).level).toBe(22);
  });

  test('the heat, vents and surges of Sector II stay out', () => {
    const sim = makeSim({ scene: 'hub', save: saveAt(3) });
    deployLateZone(sim, 'white_void');
    invulnerable(sim);
    run(sim, actions({ moveX: 1 }), 600);
    expect(sim.act2Hazards?.zoneId).toBe('hub_foundry');
    expect(sim.act2Hazards?.thermalMeter).toBe(0);
    expect(zones.some((z) => isFoundryGround('foundry', z.id))).toBe(false);
    expect(isFoundryGround('foundry', 'amber_dew')).toBe(true);
  });

  test('a Zone that is not one of them, a locked one and a dead player are refused', () => {
    const sim = makeSim({ scene: 'hub', save: saveAt(3) });
    expect(deployLateZone(sim, 'amber_dew')).toEqual({ ok: false, reason: 'unknown_zone' });
    expect(deployLateZone(sim, 'frost_monolith')).toEqual({ ok: false, reason: 'zone_locked' });
    sim.world.set(Run, { ...runState(sim), flow: 'dead' });
    expect(deployLateZone(sim, 'white_void')).toEqual({ ok: false, reason: 'player_dead' });
    step(sim, actions());
    expect(getLateFloorDescent(sim)).toBeNull();
  });
});
