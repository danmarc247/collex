/** Sector I from the gate of Outpost-04: zones, locks, floors, boss, and the closed way to Sector II. */
import { describe, expect, test } from 'vitest';
import { buildSector1GateState, sameSector1Gate } from '../../../src/game/contracts/sector1Gate';
import type { Command } from '../../../src/sim/actions';
import type { SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { step } from '../../../src/sim/step';
import { getSector1FloorDescent } from '../../../src/sim/systems/flow';
import { SECTOR1_ZONE_IDS, type Sector1ZoneId } from '../../../src/sim/systems/sectorProgress';
import { Enemy, Health } from '../../../src/sim/traits';
import { actions, invulnerable, makeSim, must, placePlayer, run, runState } from './helpers';

const send = (sim: SimInternal, ...commands: Command[]) => step(sim, actions({ commands }));

function atGate(sim: SimInternal): void {
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
}

function killAll(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy, Health)]) e.destroy();
}

function useExit(sim: SimInternal): void {
  placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
  step(sim, actions());
  step(sim, actions({ interact: true }));
}

/** Plays a zone from the gate to the way out; returns the floors seen and whether the boss came. */
function playZone(sim: SimInternal, zoneId: Sector1ZoneId) {
  send(sim, { type: 'deploy_sector1_zone', zoneId });
  const floors: number[] = [];
  let boss = false;
  const descent = must(getSector1FloorDescent(sim));
  const roster = must(TILESET_ECOLOGIES[zoneId]);
  const ids = new Set(
    [...roster.swarm, ...roster.core, ...roster.heavy, ...roster.elite, roster.boss].map((s) => s.id),
  );
  for (;;) {
    invulnerable(sim);
    floors.push(descent.currentFloor);
    expect(sim.level.tilesetId).toBe(zoneId);
    expect(sim.level.spawns.every((s) => ids.has(s.species ?? ''))).toBe(true);
    killAll(sim);
    step(sim, actions());
    if (descent.currentFloor === descent.totalFloors) break;
    useExit(sim);
  }
  run(sim, actions(), 130);
  boss = [...sim.world.query(Enemy)].some((e) => must(e.get(Enemy)).kind === 'understudy');
  killAll(sim);
  step(sim, actions());
  useExit(sim);
  return { floors, boss };
}

describe('Sector I from the hub gate', () => {
  test('A new character can only start zone 1, and Sector II is closed', () => {
    const sim = makeSim({ scene: 'hub', skipPrologue: true });
    const g = buildSector1GateState(sim);
    expect(g.zones.map((z) => [z.id, z.unlocked, z.floors])).toEqual([
      ['corroded_noir', true, 3],
      ['subdeck_media', false, 4],
      ['cyanotype_vault', false, 5],
    ]);
    expect([g.outpost2Open, g.outpost2Reason, g.suggestedZoneId]).toEqual([false, 'zones', 'corroded_noir']);
    atGate(sim);
    send(sim, { type: 'deploy_sector1_zone', zoneId: 'cyanotype_vault' });
    expect(runState(sim).scene).toBe('hub');
    send(sim, { type: 'travel', to: 'foundry' });
    expect(runState(sim).scene).toBe('hub');
  });

  test('All three zones play from the gate through every floor to the boss and back', () => {
    const sim = makeSim({ scene: 'hub', skipPrologue: true });
    const floors = { corroded_noir: 3, subdeck_media: 4, cyanotype_vault: 5 } as const;
    for (const id of SECTOR1_ZONE_IDS) {
      expect(buildSector1GateState(sim).suggestedZoneId).toBe(id);
      const r = playZone(sim, id);
      expect(r.floors).toEqual(Array.from({ length: floors[id] }, (_, i) => i + 1));
      expect(r.boss, id).toBe(true);
      expect([runState(sim).scene, runState(sim).depth]).toEqual(['hub', 0]);
      expect(buildSector1GateState(sim).zones.find((z) => z.id === id)?.status).toBe('cleared');
    }
    expect(buildSector1GateState(sim).outpost2Reason).toBe('exit_lore');
  }, 60_000);

  test('The command works only at Outpost-04, so it cannot be used to leave a zone', () => {
    const sim = makeSim({ scene: 'hub', skipPrologue: true });
    send(sim, { type: 'deploy_sector1_zone', zoneId: 'corroded_noir' });
    const level = sim.level;
    send(sim, { type: 'deploy_sector1_zone', zoneId: 'corroded_noir' });
    expect(sim.level).toBe(level);
  });

  test('An unchanged gate keeps its HUD object', () => {
    const sim = makeSim({ scene: 'hub', skipPrologue: true });
    const a = buildSector1GateState(sim);
    expect(sameSector1Gate(a, buildSector1GateState(sim))).toBe(true);
    expect(sameSector1Gate(a, null)).toBe(false);
  });
});
