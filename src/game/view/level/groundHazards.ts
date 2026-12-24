/** Draws the hazards of a level's ground: those of the Foundry, and jets, tripwires, canisters and coolant. */
import type * as THREE from 'three/webgpu';
import type { SimEvent } from '../../../sim/events';
import type { Level } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import { areFloorHazardsEnabledForScene } from '../../../sim/systems/floorHazardState';
import { isFoundryGround } from '../../../sim/zones/foundryGround';
import type { FrameInfo } from '../types';
import { createBreakableHazardView } from './breakableHazardView';
import { createFloorHazardView } from './floorHazardView';
import { createFoundryHazardView } from './foundryHazardView';

export interface GroundHazards {
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo, reducedMotion: boolean): void;
  dispose(): void;
}

/** `tilesetId` is the resolved look of the level; hubs and Sector I get nothing. */
export function createGroundHazards(
  group: THREE.Object3D,
  level: Level,
  tilesetId: string,
  paleWalls = false,
): GroundHazards {
  const foundry =
    level.theme === 'foundry' && isFoundryGround('foundry', level.tilesetId)
      ? createFoundryHazardView(group)
      : null;
  const floor = areFloorHazardsEnabledForScene(level.theme, tilesetId)
    ? [createFloorHazardView(group), createBreakableHazardView(group, paleWalls)]
    : [];
  return {
    update(sim, events, frame, reducedMotion) {
      foundry?.update(sim, events, frame);
      for (const view of floor) view.update(sim, frame, reducedMotion);
    },
    dispose() {
      foundry?.dispose();
      for (const view of floor) view.dispose();
    },
  };
}
