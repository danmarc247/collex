import type { Entity } from 'koota';
import { step } from '../../../src/sim/step';
import { killEnemy } from '../../../src/sim/systems/combat';
import {
  deployLateZone,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  getLateFloorDescent,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { exitLateFloor } from '../../../src/sim/systems/lateSectorFlow';
import { lateZone } from '../../../src/sim/systems/lateSectorProgress';
import { readGalleryRuntime } from '../../../src/sim/systems/zones/galleryRuntime';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Run } from '../../../src/sim/world/traits';

export const levelOf = (sim: SimInternal): number => sim.world.get(Run)?.level ?? 0;

export const enemiesOf = (sim: SimInternal): Entity[] => [...sim.world.query(Enemy)];

/** Kills by the game's own death path; the player takes no part, so no weapon or damage number matters. */
export function killAll(sim: SimInternal, targets: readonly Entity[] = enemiesOf(sim)): void {
  for (const e of targets) killEnemy(sim, e, false);
  sim.pendingExplosions.length = 0;
}

/** Deploys a Zone of any Sector. */
export function deployZone(sim: SimInternal, zoneId: string): void {
  // biome-ignore lint/suspicious/noExplicitAny: each Sector has its own union of Zone ids
  const id = zoneId as any;
  const result = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'].includes(zoneId)
    ? deploySector1Zone(sim, id)
    : ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'].includes(zoneId)
      ? deploySector2Zone(sim, id)
      : lateZone(zoneId)
        ? deployLateZone(sim, zoneId, { ignoreZoneLocks: true })
        : deploySector3Zone(sim, id, { ignoreZoneLocks: true });
  if (!result.ok) throw new Error(`${zoneId}: ${result.reason}`);
  step(sim, noActions());
}

export const descentOf = (sim: SimInternal) =>
  getSector1FloorDescent(sim) ??
  getSector2FloorDescent(sim) ??
  getSector3FloorDescent(sim) ??
  getLateFloorDescent(sim);

/** Goes down one floor; its enemies must be dead. */
export function descend(sim: SimInternal): void {
  if (getLateFloorDescent(sim)) {
    if (!exitLateFloor(sim)) throw new Error('descend: the gate is shut');
    step(sim, noActions());
    return;
  }
  const go = getSector1FloorDescent(sim)
    ? descendSector1Floor
    : getSector2FloorDescent(sim)
      ? descendSector2Floor
      : descendSector3Floor;
  // The triptych puzzle is not part of a kill run: open its light wall.
  const gate = readGalleryRuntime(sim)?.triptych?.gate as { blocksPath: boolean } | undefined;
  if (gate) gate.blocksPath = false;
  const result = go(sim);
  if (!result.ok) throw new Error(`descend: ${result.reason}`);
  step(sim, noActions());
}

/** Kills everything on the current last floor, waits for the boss and leaves it alive. */
export function summonBoss(sim: SimInternal): Entity {
  killAll(sim);
  for (let i = 0; i < 400; i++) {
    step(sim, noActions());
    const boss = enemiesOf(sim).find((e) => e.get(Enemy)?.kind === 'understudy');
    if (boss) return boss;
  }
  throw new Error('no boss');
}

/** One full clear: every enemy of every floor, then the boss. */
export function clearZone(sim: SimInternal, zoneId: string, collect?: () => void): void {
  deployZone(sim, zoneId);
  for (;;) {
    const descent = descentOf(sim);
    if (!descent) throw new Error('no descent');
    if (descent.currentFloor >= descent.totalFloors) break;
    killAll(sim);
    collect?.();
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  collect?.();
  killAll(sim, [boss]);
  collect?.();
  step(sim, noActions());
}
