/**
 * Towers around the ground (openspec: monolith-scale). All of them are one still mesh and one draw call.
 * Each frame only writes the height at which every tower ends for the present camera.
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level';
import { DRAW_ORDER } from '../../wallVisibility/behindMaterials';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import type { TilesetId } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { placeTowers, type Tower } from './placeTowers';
import { floorBehind, floorOf, sightCut } from './sightLine';
import { createTowerMaterial, MOST_TOWERS } from './towerMaterial';
import { MASS_PARTS, type PartName, TOWER_FILE, TOWER_PARTS, TOWER_ROWS } from './towerTable';

export type PartShapes = Readonly<Record<PartName, THREE.BufferGeometry>>;
const NAMES: readonly PartName[] = [...TOWER_PARTS, ...MASS_PARTS];

export interface TowersPart {
  readonly mesh: THREE.Mesh;
  readonly towers: readonly Tower[];
  update(eye: THREE.Vector3, focus: { readonly x: number; readonly z: number }): void;
  dispose(): void;
}

let loading: Promise<PartShapes> | null = null;

/** The parts are small and shared by all Zones, so they stay in memory. */
export function loadTowerParts(): Promise<PartShapes> {
  loading ??= readParts().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Own fetch: after an address that cannot be read, a second load by three's `FileLoader` never ends. */
async function readParts(): Promise<PartShapes> {
  const response = await fetch(`${import.meta.env?.BASE_URL ?? '/'}${TOWER_FILE}`);
  if (!response.ok) throw new Error(`${TOWER_FILE}: ${response.status}`);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '');
  return partShapes(scene);
}

export function partShapes(scene: THREE.Object3D): PartShapes {
  const found: Partial<Record<PartName, THREE.BufferGeometry>> = {};
  for (const name of NAMES) {
    const mesh = scene.getObjectByName(name);
    if (!(mesh instanceof THREE.Mesh)) throw new Error(`Tower part ${name} is missing`);
    found[name] = mesh.geometry;
  }
  return found as PartShapes;
}

const corners = (g: THREE.BufferGeometry) => g.index?.count ?? g.getAttribute('position').count;
export const trianglesOf = (parts: PartShapes) =>
  Object.fromEntries(NAMES.map((n) => [n, corners(parts[n]) / 3])) as Record<PartName, number>;

/** All towers as one shape in world metres. */
export function buildTowers(towers: readonly Tower[], parts: PartShapes): THREE.BufferGeometry {
  const verts = towers.reduce((sum, t) => sum + parts[t.part].getAttribute('position').count, 0);
  const index = new Uint32Array(towers.reduce((sum, t) => sum + corners(parts[t.part]), 0));
  const data = {
    position: new Float32Array(verts * 3),
    normal: new Float32Array(verts * 3),
    color: new Float32Array(verts * 3),
    uv: new Float32Array(verts * 2),
    aTower: new Float32Array(verts),
  };
  let v = 0;
  let i = 0;
  towers.forEach((t, id) => {
    const shape = parts[t.part];
    const [pos, nor, col] = ['position', 'normal', 'color'].map((n) => shape.getAttribute(n)) as [
      THREE.BufferAttribute,
      THREE.BufferAttribute,
      THREE.BufferAttribute,
    ];
    const [s, c] = [Math.sin(t.yaw), Math.cos(t.yaw)];
    const first = v;
    for (let k = 0; k < pos.count; k++, v++) {
      const [px, py, pz] = [pos.getX(k) * t.wide, pos.getY(k) * t.tall, pos.getZ(k) * t.wide];
      const [nx, ny, nz] = [nor.getX(k) / t.wide, nor.getY(k) / t.tall, nor.getZ(k) / t.wide];
      const n = Math.hypot(nx, ny, nz);
      const [x, z] = [t.x + c * px + s * pz, t.z + c * pz - s * px];
      const [wx, wy, wz] = [(c * nx + s * nz) / n, ny / n, (c * nz - s * nx) / n];
      data.position.set([x, py, z], v * 3);
      data.normal.set([wx, wy, wz], v * 3);
      data.color.set([col.getX(k), col.getY(k), 1], v * 3);
      // The concrete lies on each side as it is seen from there.
      data.uv.set(Math.abs(wy) > 0.7 ? [x, z] : [Math.abs(wx) > Math.abs(wz) ? z : x, py], v * 2);
      data.aTower[v] = id;
    }
    const count = corners(shape);
    for (let k = 0; k < count; k++) index[i++] = first + (shape.index?.getX(k) ?? k);
  });
  const out = new THREE.BufferGeometry();
  for (const [name, array] of Object.entries(data))
    out.setAttribute(name, new THREE.BufferAttribute(array, array.length / verts));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

export function createTowers(
  level: Level,
  tileset: TilesetId,
  parts: PartShapes,
  uniforms: Pick<LevelUniforms, 'focus'>,
  maps?: Pick<SurfaceMaps, 'color' | 'tile'>,
): TowersPart | null {
  const row = TOWER_ROWS[tileset];
  if (!row) return null;
  const floor = floorOf(level);
  const towers = placeTowers(level, row, trianglesOf(parts), floor).slice(0, MOST_TOWERS);
  const behind = towers.map((t) => floorBehind(floor, t));
  const { material, cuts } = createTowerMaterial(ZONE_PALETTES[tileset], row.light, uniforms, maps);
  const geometry = buildTowers(towers, parts);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'towers';
  // Like the walls: what they cover counts as covered.
  mesh.renderOrder = DRAW_ORDER.walls;
  return {
    mesh,
    towers,
    update(eye, focus) {
      for (let k = 0; k < towers.length; k++)
        cuts[k] = sightCut(towers[k] as Tower, behind[k] as Float32Array, eye, focus);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
