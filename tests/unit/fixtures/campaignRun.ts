import type { Entity } from 'koota';
import { noActions } from '../../../src/sim/actions';
import { step } from '../../../src/sim/step';
import { beginCampaignFloor } from '../../../src/sim/systems/campaignXp';
import { killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import {
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
  loadLevel,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Enemy, Run } from '../../../src/sim/traits';
import { readGalleryRuntime } from '../../../src/sim/zones/galleryRuntime';

/** Zones without a deploy path yet; `clearZone` plays them on tenement floors with the same XP plan. */
export const STAND_IN_ZONES: readonly string[] = [
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
];
const STAND_IN_FLOORS = 4;

export const levelOf = (sim: SimInternal): number => sim.world.get(Run)?.level ?? 0;

export const enemiesOf = (sim: SimInternal): Entity[] => [...sim.world.query(Enemy)];

/** Kills by the game's own death path; the player takes no part, so no weapon or damage number matters. */
export function killAll(sim: SimInternal, targets: readonly Entity[] = enemiesOf(sim)): void {
  for (const e of targets) killEnemy(sim, e, false);
  sim.pendingExplosions.length = 0;
}

/** Deploys a Zone of Sectors I to III. */
export function deployZone(sim: SimInternal, zoneId: string): void {
  // biome-ignore lint/suspicious/noExplicitAny: each Sector has its own union of Zone ids
  const id = zoneId as any;
  const result = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'].includes(zoneId)
    ? deploySector1Zone(sim, id)
    : ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'].includes(zoneId)
      ? deploySector2Zone(sim, id)
      : deploySector3Zone(sim, id, { ignoreZoneLocks: true });
  if (!result.ok) throw new Error(`${zoneId}: ${result.reason}`);
  step(sim, noActions());
}

const descentOf = (sim: SimInternal) =>
  getSector1FloorDescent(sim) ?? getSector2FloorDescent(sim) ?? getSector3FloorDescent(sim);

/** Goes down one floor; its enemies must be dead. */
export function descend(sim: SimInternal): void {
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

function clearStandIn(sim: SimInternal, zoneId: string): void {
  for (let floor = 1; floor <= STAND_IN_FLOORS; floor++) {
    loadLevel(sim, 'tenement', 0);
    const placed = enemiesOf(sim).map((entity) => ({ entity, elite: entity.get(Enemy)?.elite === true }));
    beginCampaignFloor(sim, { zoneId, floor, totalFloors: STAND_IN_FLOORS, layout: 'tenement', placed });
    step(sim, noActions());
    killAll(sim);
  }
  const { x, z } = sim.level.exit;
  spawnEnemy(sim, 'understudy', x, z, { pack: 9999, elite: false, level: 1, awake: true });
  step(sim, noActions());
  killAll(sim);
}

/** One full clear: every enemy of every floor, then the boss. */
export function clearZone(sim: SimInternal, zoneId: string): void {
  if (STAND_IN_ZONES.includes(zoneId)) {
    clearStandIn(sim, zoneId);
    return;
  }
  deployZone(sim, zoneId);
  for (;;) {
    const descent = descentOf(sim);
    if (!descent) throw new Error('no descent');
    if (descent.currentFloor >= descent.totalFloors) break;
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  killAll(sim, [summonBoss(sim)]);
  step(sim, noActions());
}
