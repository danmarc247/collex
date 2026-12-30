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
import { recolour } from './harmony/finishes';
import type { ZonePalette } from './harmony/zonePalettes';
import { HAZARD_METAL } from './hazardMetal';
import type { TilesetId } from './tilesets';

/** Hardware flat in the floor. It marks a dangerous lane, so it stays dark on a white floor. */
const LANES: ReadonlySet<string> = new Set(['vent_grate', 'wire_channel']);

export interface GroundHazards {
  /** Every model is read. */
  readonly ready: Promise<void>;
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
  palette?: ZonePalette,
): GroundHazards {
  const foundry =
    level.theme === 'foundry' && isFoundryGround('foundry', level.tilesetId)
      ? createFoundryHazardView(group, tilesetId as TilesetId)
      : null;
  const floor = areFloorHazardsEnabledForScene(level.theme, tilesetId)
    ? [createFloorHazardView(group), createBreakableHazardView(group, paleWalls)]
    : [];
  // The bodies belong to the Zone; what glows on them warns and keeps its colour.
  if (palette) {
    for (const view of floor) {
      for (const child of view.group.children) {
        const mesh = child as THREE.Mesh;
        if ((mesh.material as THREE.Material).name === HAZARD_METAL)
          recolour(mesh.geometry, palette, LANES.has(mesh.name) ? 'dark' : 'hazard');
      }
    }
  }
  // The full lane can be visible even when both endpoints are off screen.
  const sphere = new THREE.Sphere();
  const visible = (x: number, z: number, radius: number) => {
    sphere.center.set(x, 0.6, z);
    sphere.radius = radius;
    return frustum.intersectsSphere(sphere);
  };
  return {
    ready: foundry?.ready ?? Promise.resolve(),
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
