/** Where the floor devices of an outpost or a Zone stand, for their review jumps. */
import { hexToWorld } from '../../sim/core';
import {
  createPrismStateForLevel,
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_ZONE_PARAMS,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { cellToWorld } from '../view/level/hubLandmarks/cells';
import { HUB_DIORAMA_WORLD_OFFSET, HUB_ROTUNDA_CELL } from '../view/level/hubLandmarks/outpost1.data';

export type Device = 'post' | 'portal' | 'arch' | 'gate' | 'plinth' | 'prism' | 'map' | 'mapTwo';
type Spot = { x: number; z: number };

const [middle] = HUB_GALLERY_ZONE_PARAMS.spawnCell;

const PLACES: Record<Device, (sim: Sim) => readonly Spot[]> = {
  post: (sim) => sim.act2Hazards?.landmarks ?? [],
  portal: () => HUB_GALLERY_PORTAL_ANCHORS.map(({ hubCell: [col, row] }) => hexToWorld(col, row)),
  arch: () => [hexToWorld(middle, 15)],
  gate: (sim) => [sim.level.exit],
  plinth: () => [hexToWorld(middle - 6, 19), hexToWorld(middle + 6, 19)],
  prism: (sim) => createPrismStateForLevel(sim.level).prisms.map((p) => p.position),
  map: () => {
    const { x, z } = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);
    return [{ x: x + HUB_DIORAMA_WORLD_OFFSET.x, z: z + HUB_DIORAMA_WORLD_OFFSET.z }];
  },
  mapTwo: () => [cellToWorld(12.5, 13)],
};

export const placesOfDevice = (sim: Sim, device: Device): readonly Spot[] => PLACES[device](sim);
