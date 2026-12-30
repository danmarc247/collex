/** Plays a replay twice, with and without a rival, and lists what each floor holds and pays. */
import { entityIndex } from '../../../../src/sim/core';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { type InspectorOrder, readInspector } from '../../../../src/sim/systems/rogueInspectors';
import { noActions } from '../../../../src/sim/world/actions';
import { Drop, Enemy, Health, Position, Run } from '../../../../src/sim/world/traits';
import { deployZone, descend, descentOf, enemiesOf, killAll } from '../../fixtures/campaignRun';
import { type ContractId, setRunContractsForTests } from '../replayContracts/kit';
import { closeAll, veteran } from './kit';

export interface FloorBook {
  readonly floor: number;
  readonly rival: string | null;
  readonly enemies: number;
  /** Everything that must not move: enemies, places, quota, XP, drops, gate. */
  readonly record: string;
}

const enemiesNow = (sim: SimInternal) =>
  enemiesOf(sim).map((e) => {
    const { kind, elite, level, pack } = e.get(Enemy) ?? {};
    // The upper bits of an entity number name the world, and each run has its own.
    return [entityIndex(e as number), kind, elite, level, pack, e.get(Health)?.max, e.get(Position)];
  });

const dropsNow = (sim: SimInternal) =>
  [...sim.world.query(Drop)].map((e) => {
    const { what, amount, tier, item } = e.get(Drop) ?? {};
    return [what, amount, tier, item];
  });

export function playRun(
  seed: number,
  zoneId: string,
  order: InspectorOrder,
  contracts: ContractId[] = [],
): { floors: FloorBook[] } {
  const sim = veteran(seed, order);
  if (contracts.length > 0) setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  const floors: FloorBook[] = [];
  for (;;) {
    const descent = descentOf(sim);
    if (!descent) throw new Error('no descent');
    const rival = readInspector(sim);
    const before = enemiesNow(sim);
    killAll(sim);
    const drops = dropsNow(sim);
    step(sim, noActions());
    const r = sim.world.get(Run);
    const last = descent.currentFloor >= descent.totalFloors;
    if (!last && !r?.exitOpen && enemiesOf(sim).length > 0) throw new Error(`${zoneId}: enemies left`);
    floors.push({
      floor: descent.currentFloor,
      rival: rival ? `${rival.technique} ${rival.name}` : null,
      enemies: before.length,
      record: JSON.stringify([before, drops, r?.level, r?.xp, r?.kills, r?.exitOpen, sim.guards]),
    });
    if (last) {
      // The next run gets the same world number: contract rewards still depend on it.
      closeAll();
      return { floors };
    }
    descend(sim);
  }
}
