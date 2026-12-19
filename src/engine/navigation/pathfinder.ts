/**
 * NavMesh Pathfinding Module (`three-pathfinding@1.3.0`).
 *
 * Builds a polygon NavMesh zone directly from the active level's hexagonal floor geometry,
 * giving click-to-move and macro-map traversal smooth funnel-smoothed waypoints across
 * 6–12x macro hex maps.
 */
import * as THREE from 'three/webgpu';
import { Pathfinding } from 'three-pathfinding';
import { markUsed } from '../libraryRegistry';

const ZONE_ID = 'collex-hex';

export interface NavPathfinder {
  readonly ready: boolean;
  /** Computes a smoothed sequence of world XZ waypoints from `start` to `end`, or null if unreachable. */
  findPath(startX: number, startZ: number, endX: number, endZ: number): { x: number; z: number }[] | null;
  dispose(): void;
}

/**
 * Merges an array of floor BufferGeometries into a single non-indexed triangle mesh suitable for
 * `Pathfinding.createZone(...)` and builds the NavMesh zone once per level.
 */
export function createNavPathfinder(floorMeshes: readonly THREE.Mesh[]): NavPathfinder {
  markUsed('three-pathfinding');
  const pathfinder = new Pathfinding();
  let ready = false;
  let groupId = 0;

  try {
    const positions: number[] = [];
    const tmp = new THREE.Vector3();
    for (const m of floorMeshes) {
      const geo = m.geometry;
      const pos = geo.getAttribute('position');
      if (!pos) continue;
      m.updateMatrixWorld(true);
      const idx = geo.getIndex();
      if (idx) {
        const arr = idx.array;
        for (let i = 0; i < arr.length; i++) {
          const vi = arr[i] as number;
          tmp.fromBufferAttribute(pos, vi).applyMatrix4(m.matrixWorld);
          positions.push(tmp.x, tmp.y, tmp.z);
        }
      } else {
        for (let i = 0; i < pos.count; i++) {
          tmp.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          positions.push(tmp.x, tmp.y, tmp.z);
        }
      }
    }
    if (positions.length >= 9) {
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const zone = Pathfinding.createZone(merged as unknown as Parameters<typeof Pathfinding.createZone>[0]);
      pathfinder.setZoneData(ZONE_ID, zone);
      merged.dispose();
      ready = true;
    }
  } catch {
    ready = false;
  }

  const vStart = new THREE.Vector3();
  const vEnd = new THREE.Vector3();

  return {
    get ready() {
      return ready;
    },
    findPath(startX, startZ, endX, endZ) {
      if (!ready) return null;
      vStart.set(startX, 0, startZ);
      vEnd.set(endX, 0, endZ);
      try {
        groupId = pathfinder.getGroup(ZONE_ID, vStart as never) ?? 0;
        const pts = pathfinder.findPath(vStart as never, vEnd as never, ZONE_ID, groupId);
        if (!pts || pts.length === 0) return null;
        return pts.map((p) => ({ x: p.x, z: p.z }));
      } catch {
        return null;
      }
    },
    dispose() {
      ready = false;
      const zones = (pathfinder as unknown as { zones?: Record<string, unknown> }).zones;
      if (zones) delete zones[ZONE_ID];
    },
  };
}
