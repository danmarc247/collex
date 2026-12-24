/** The guard of a floor's exit in its real room, with its escort, played by the scripted fighter. */
import type { Entity } from 'koota';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { wakePack } from '../../../src/sim/systems/combat';
import type { Command } from '../../../src/sim/world/actions';
import { Enemy, Position } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { actions, must, placePlayer } from './helpers';
import { alive, equipFighter, type Fighter, fightStep, nearestFoe } from './scriptedFighter';

const DEPLOY = ['deploy_sector1_zone', 'deploy_sector2_zone'];
const LIMIT = 60 * 600;

/** Seconds until the guard of the first floor is dead. `depth` 1 to 4: Sector I has no such guards. */
export function guardSeconds(depth: number, index: number, seed: number, f: Fighter): number {
  const zone = must(must(ROUTE[depth]).zones[index]);
  const sim = createSim({ scene: 'hub', seed, save: saveAt(depth, { cleared: index }) }) as SimInternal;
  equipFighter(sim, f);
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
  const type = DEPLOY[depth] ?? 'deploy_zone';
  step(sim, actions({ commands: [{ type, zoneId: zone.id } as unknown as Command] }));
  step(sim, actions());
  const all = [...sim.world.query(Enemy)];
  const guard: Entity = must(all.find((e) => must(e.get(Enemy)).kind === 'understudy'));
  const { pack } = must(guard.get(Enemy));
  for (const e of all) if (must(e.get(Enemy)).pack !== pack) e.destroy();
  const at = must(guard.get(Position));
  const escort = [...sim.world.query(Enemy)].find((e) => e !== guard);
  const beside = escort ? must(escort.get(Position)) : { x: at.x + 2.5, z: at.z };
  placePlayer(sim, (beside.x + at.x) / 2, (beside.z + at.z) / 2);
  wakePack(sim, pack);
  let n = 0;
  while (n < LIMIT && alive(sim, guard)) fightStep(sim, nearestFoe(sim, guard) ?? guard, f, n++);
  destroySim(sim);
  return n < LIMIT ? n / 60 : Number.POSITIVE_INFINITY;
}
