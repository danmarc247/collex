/**
 * Loose parts on the floor of a Zone. Drawing only: no collision, nothing in the simulation. One instanced mesh
 * per kind of part, one mesh for the shade under them. The level is cut into squares; only those the camera can
 * see are drawn, and a buffer is written only when that set of squares changes.
 */
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../../sim/world/sim';
import { instanceCapacity } from '../../instances';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { TilesetId } from '../tilesets';
import { keepClear } from './keepClear';
import { createLitterShade } from './litterShade';
import { litterRow, partsOf } from './litterTable.data';
import { buildPart } from './parts';
import { type LitterPiece, placeLitter } from './placeLitter';

/** Metres. */
const SQUARE = 8;
/** Just above the shade, so that a sheet of paper is not darkened by its own. */
export const LITTER_HEIGHT = 0.015;
/** Metres a part may reach out of its square, and up. */
const MARGIN = 0.25;

export interface LitterView {
  readonly meshes: readonly THREE.Mesh[];
  /** Triangles drawn after the last `cull()`, the shade included. */
  readonly triangles: number;
  cull(frustum: THREE.Frustum): void;
  dispose(): void;
}

interface Batch {
  readonly mesh: THREE.InstancedMesh;
  readonly triangles: number;
  /** Matrix and lightness of every piece of a square, by the number of the square. */
  readonly squares: ReadonlyMap<number, { matrices: Float32Array; tones: Float32Array }>;
}

export function createLitterMaterial(): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  material.name = 'floor-litter';
  // Paper, foil and glass are single sheets, seen from both sides.
  material.side = THREE.DoubleSide;
  return material;
}

/** `share` of the pieces is drawn; 0 builds nothing. */
export function createFloorLitter(
  sim: Sim,
  tileset: TilesetId,
  palette: ZonePalette,
  share: number,
): LitterView | null {
  const row = share > 0 ? litterRow(tileset) : undefined;
  if (!row) return null;
  const plan = placeLitter(sim.level, row, keepClear(sim));
  const pieces = plan.pieces.filter((p) => p.rank < share);
  if (!pieces.length) return null;

  const across = Math.ceil((sim.level.w + 1) / SQUARE) + 1;
  const squareOf = (p: LitterPiece) => Math.floor(p.z / SQUARE) * across + Math.floor(p.x / SQUARE);
  const bounds = new Map<number, THREE.Box3>();
  for (const p of pieces) {
    const key = squareOf(p);
    if (bounds.has(key)) continue;
    const [x, z] = [Math.floor(p.x / SQUARE) * SQUARE, Math.floor(p.z / SQUARE) * SQUARE];
    bounds.set(
      key,
      new THREE.Box3(
        new THREE.Vector3(x - MARGIN, 0, z - MARGIN),
        new THREE.Vector3(x + SQUARE + MARGIN, MARGIN, z + SQUARE + MARGIN),
      ),
    );
  }

  const material = createLitterMaterial();
  const place = new THREE.Object3D();
  const batches = partsOf(row).flatMap(([part, paint]): Batch[] => {
    const own = pieces.filter((p) => p.part === part);
    if (!own.length) return [];
    const geometry = buildPart(part, paint);
    const mesh = new THREE.InstancedMesh(geometry, material, instanceCapacity(own.length));
    mesh.name = `litter-${part}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    // The squares are culled here.
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(mesh.instanceMatrix.count * 3).fill(1),
      3,
    );
    const lists = new Map<number, LitterPiece[]>();
    for (const p of own) {
      const key = squareOf(p);
      const list = lists.get(key);
      if (list) list.push(p);
      else lists.set(key, [p]);
    }
    const squares = new Map<number, { matrices: Float32Array; tones: Float32Array }>();
    for (const [key, list] of lists) {
      const matrices = new Float32Array(list.length * 16);
      const tones = new Float32Array(list.length * 3);
      list.forEach((p, i) => {
        place.position.set(p.x, LITTER_HEIGHT, p.z);
        place.rotation.y = p.yaw;
        place.scale.setScalar(p.scale);
        place.updateMatrix();
        place.matrix.toArray(matrices, i * 16);
        tones.fill(p.tone, i * 3, i * 3 + 3);
      });
      squares.set(key, { matrices, tones });
    }
    return [{ mesh, triangles: geometry.getAttribute('position').count / 3, squares }];
  });

  const shade = createLitterShade(pieces, plan.smudges, palette);
  const shadeTriangles = (pieces.length + plan.smudges.length) * 2;
  const squares = [...bounds];
  let shown: number[] = [];
  let next: number[] = [];
  let triangles = 0;

  const write = () => {
    triangles = shadeTriangles;
    for (const { mesh, squares: own, triangles: each } of batches) {
      const matrices = mesh.instanceMatrix.array as Float32Array;
      const colour = mesh.instanceColor as THREE.InstancedBufferAttribute;
      let n = 0;
      for (const key of shown) {
        const square = own.get(key);
        if (!square) continue;
        matrices.set(square.matrices, n * 16);
        (colour.array as Float32Array).set(square.tones, n * 3);
        n += square.tones.length / 3;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      triangles += n * each;
      if (n === 0) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n * 16);
      mesh.instanceMatrix.needsUpdate = true;
      colour.clearUpdateRanges();
      colour.addUpdateRange(0, n * 3);
      colour.needsUpdate = true;
    }
  };
  // Everything at first, so that the warm-up behind the loading screen sees every mesh.
  shown = squares.map(([key]) => key);
  write();

  return {
    meshes: [...batches.map((b) => b.mesh), shade.mesh],
    get triangles() {
      return triangles;
    },
    cull(frustum) {
      next.length = 0;
      for (const [key, box] of squares) if (frustum.intersectsBox(box)) next.push(key);
      if (next.length === shown.length && next.every((key, i) => key === shown[i])) return;
      [shown, next] = [next, shown];
      write();
    },
    dispose() {
      for (const { mesh } of batches) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      shade.dispose();
      material.dispose();
    },
  };
}
