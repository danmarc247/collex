/** Draws the hazards of a level's ground: those of the Foundry, and jets, tripwires, canisters and coolant. */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import { areFloorHazardsEnabledForScene, isFoundryGround } from '../../../sim/systems';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo } from '../types';
import { createBreakableHazardView } from './breakableHazardView';
import { createFloorHazardView } from './floorHazardView';
import { createFoundryHazardView } from './foundryHazardView';

export interface GroundHazards {
  /** `calm`: reduced motion or *Reduce flashing*, nothing flickers. */
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo, calm: boolean): void;
  dispose(): void;
}

/** `tilesetId` is the resolved look of the level; hubs and Sector I get nothing. */
export function createGroundHazards(
  group: THREE.Object3D,
  level: Level,
  tilesetId: string,
  paleWalls = false,
  frustum: THREE.Frustum,
): GroundHazards {
  const foundry =
    level.theme === 'foundry' && isFoundryGround('foundry', level.tilesetId)
      ? createFoundryHazardView(group)
      : null;
  const floor = areFloorHazardsEnabledForScene(level.theme, tilesetId)
    ? [createFloorHazardView(group), createBreakableHazardView(group, paleWalls)]
    : [];
  // The full lane can be visible even when both endpoints are off screen.
  const sphere = new THREE.Sphere();
  const visible = (x: number, z: number, radius: number) => {
    sphere.center.set(x, 0.6, z);
    sphere.radius = radius;
    return frustum.intersectsSphere(sphere);
  };
  return {
    update(sim, events, frame, calm) {
      foundry?.update(sim, events, frame, calm, visible);
      if (!floor.length) return;
      for (const view of floor) view.update(sim, frame, calm, visible);
    },
    dispose() {
      foundry?.dispose();
      for (const view of floor) view.dispose();
    },
  };
}
