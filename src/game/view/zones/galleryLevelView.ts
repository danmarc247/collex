/**
 * Mounts the Sector III hub or zone view on a level and feeds it the live zone state.
 * Reads the simulation only.
 */
import * as THREE from 'three/webgpu';
import { HEX_R, hexToWorld } from '../../../sim/hex';
import { type Level, Tile } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import {
  buildBloomLayoutForLevel,
  createPrismStateForLevel,
  galleryArenaRect,
  isGalleryZoneId,
  triptychPositionsForLevel,
  type WorldRect,
} from '../../../sim/zones/galleryArena';
import { readGalleryRuntime } from '../../../sim/zones/galleryRuntime';
import { createHubGalleryState } from '../../../sim/zones/hubGallery';
import { createTriptychMonolithState } from '../../../sim/zones/opticZones';
import { createGalleryOpticView } from './galleryOpticView';
import { createHubGalleryView } from './hubGalleryView';

export interface GalleryLevelView {
  update(sim: Sim, timeSec: number): void;
  dispose(): void;
}

/** The floor cells inside the arena as one flat mesh, so the mirror sheen stops at the walls. */
function arenaFloorGeometry(level: Level, rect: WorldRect): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const corner = (cx: number, cz: number, i: number): [number, number] => {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    return [cx + HEX_R * Math.cos(a), cz + HEX_R * Math.sin(a)];
  };
  const push = (x: number, z: number): void => {
    positions.push(x, 0.012, z);
    normals.push(0, 1, 0);
    uvs.push((x - rect.minX) / (rect.maxX - rect.minX), (z - rect.minZ) / (rect.maxZ - rect.minZ));
  };
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    const c = hexToWorld(i % level.w, Math.floor(i / level.w));
    if (c.x < rect.minX || c.x > rect.maxX || c.z < rect.minZ || c.z > rect.maxZ) continue;
    for (let k = 0; k < 6; k++) {
      push(c.x, c.z);
      push(...corner(c.x, c.z, k + 1));
      push(...corner(c.x, c.z, k));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

export function createGalleryLevelView(parent: THREE.Group, level: Level): GalleryLevelView | null {
  if (level.tilesetId === 'hub_gallery') {
    const view = createHubGalleryView(createHubGalleryState(level.seed));
    parent.add(view.group);
    return {
      update(sim, timeSec) {
        const state = readGalleryRuntime(sim)?.hubGallery;
        if (state) view.update(state, timeSec);
      },
      dispose: () => view.dispose(),
    };
  }

  const zoneId = level.tilesetId;
  if (!isGalleryZoneId(zoneId)) return null;
  const view = createGalleryOpticView({
    gatePosition: [level.exit.x, level.exit.z],
    ...(zoneId === 'bloom_gallery' ? { bloomLayout: buildBloomLayoutForLevel(level) } : {}),
  });
  parent.add(view.group);
  let floorGeometry: THREE.BufferGeometry | null = null;

  // Build the zone's meshes now, so their shaders compile with the level and not mid-fight.
  if (zoneId === 'bloom_gallery') {
    view.updateBloom(buildBloomLayoutForLevel(level), 0);
  } else if (zoneId === 'triptych_monolith') {
    const positions = triptychPositionsForLevel(level);
    view.updateTriptych(createTriptychMonolithState(level.seed, { positions }), 0);
  } else {
    floorGeometry = arenaFloorGeometry(level, galleryArenaRect(level));
    view.mirrorFloorMesh.geometry = floorGeometry;
    view.mirrorFloorMesh.position.set(0, 0, 0);
    // A sheen over the floor: paint and floor detail stay visible.
    view.mirrorFloorMaterial.transparent = true;
    view.mirrorFloorMaterial.opacity = 0.35;
    view.mirrorFloorMaterial.depthWrite = false;
    view.updatePrism(createPrismStateForLevel(level), 0);
  }

  return {
    update(sim, timeSec) {
      const runtime = readGalleryRuntime(sim);
      if (runtime?.bloomLayout) view.updateBloom(runtime.bloomLayout, timeSec);
      if (runtime?.triptych) view.updateTriptych(runtime.triptych, timeSec);
      if (runtime?.laserPrism) view.updatePrism(runtime.laserPrism, timeSec);
    },
    dispose() {
      floorGeometry?.dispose();
      view.dispose();
    },
  };
}
