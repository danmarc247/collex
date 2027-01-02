/** The station models of the outposts: which station uses which file, and how a file becomes one geometry. */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { createTemplateCache, floatGeometry, loadPackedGltf } from '../../../../engine/assets';
import { OPERATOR_STAND_OFFSET } from '../../../../shared/operatorStand';
import type { StationKind } from '../../../../sim/level';
import type { TilesetId } from '../tilesets';

export type HubStationGlbId =
  | 'grit_station_workbench'
  | 'grit_station_telemetry_rack'
  | 'grit_station_salvage_press'
  | 'grit_station_supply_locker';

/** Pell Hargreave, Maren Solis, Vesper Kroll, Marguerite Okonkwo-Bell and Philippa Marrow. */
export const HUB_OPERATORS = [
  'op_quartermaster',
  'op_optics_tech',
  'op_telemetry_archivist',
  'op_lamp_rigger',
  'op_records_clerk',
] as const;
export type HubOperatorGlbId = (typeof HUB_OPERATORS)[number];

export interface HubStationAssetSpec {
  readonly stationGlb: HubStationGlbId;
  /** Who works there, where in the space of the station (+z is its front), and turned how far. */
  readonly operator?: {
    readonly glb: HubOperatorGlbId;
    /** Outposts where somebody else has the post. */
    readonly elsewhere?: Partial<Record<TilesetId, HubOperatorGlbId>>;
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
  };
}

export const HUB_STATION_ASSETS: Partial<Record<StationKind, HubStationAssetSpec>> = {
  merchant: {
    stationGlb: 'grit_station_supply_locker',
    operator: { glb: 'op_quartermaster', ...OPERATOR_STAND_OFFSET.merchant, yaw: 0.38 },
  },
  gaffer: {
    stationGlb: 'grit_station_workbench',
    operator: {
      glb: 'op_optics_tech',
      elsewhere: { hub_foundry: 'op_lamp_rigger', hub_bleach: 'op_lamp_rigger' },
      ...OPERATOR_STAND_OFFSET.gaffer,
      yaw: 0.38,
    },
  },
  supervisor: {
    stationGlb: 'grit_station_telemetry_rack',
    operator: {
      glb: 'op_telemetry_archivist',
      elsewhere: {
        hub_foundry: 'op_records_clerk',
        hub_gallery: 'op_records_clerk',
        hub_bleach: 'op_records_clerk',
        hub_collapse: 'op_records_clerk',
      },
      ...OPERATOR_STAND_OFFSET.supervisor,
      yaw: 0.38,
    },
  },
  vending: { stationGlb: 'grit_station_supply_locker' },
  proptable: { stationGlb: 'grit_station_workbench' },
  dubbing: { stationGlb: 'grit_station_salvage_press' },
};

/** The file of whoever works at a station of an outpost. null: nobody does. */
export function operatorAt(spec: HubStationAssetSpec, outpost: TilesetId): HubOperatorGlbId | null {
  const { operator } = spec;
  return operator ? (operator.elsewhere?.[outpost] ?? operator.glb) : null;
}

export interface StationTemplate {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardNodeMaterial;
}

let gltfLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  }
  return gltfLoader;
}

function runtimeUrlFor(glbPath: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${glbPath.replace(/^public\/?/, '').replace(/^\//, '')}`;
}

/** Loads a model below `public/`. */
export const loadStationFile = (path: string) => loadPackedGltf(getLoader(), runtimeUrlFor(path));

export function toNodeMaterial(mat: THREE.Material, label: string): THREE.MeshStandardNodeMaterial {
  const m = mat as THREE.MeshStandardMaterial;
  const nodeMat = new THREE.MeshStandardNodeMaterial({
    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
    map: m.map ?? null,
    normalMap: m.normalMap ?? null,
    normalScale: m.normalScale ? m.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: m.roughnessMap ?? null,
    metalnessMap: m.metalnessMap ?? null,
    roughness: typeof m.roughness === 'number' ? m.roughness : 1,
    metalness: typeof m.metalness === 'number' ? m.metalness : 1,
    emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: m.emissiveMap ?? null,
    emissiveIntensity: typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 1,
    transparent: m.transparent ?? false,
    alphaTest: m.alphaTest ?? 0,
    side: m.side ?? THREE.FrontSide,
  });
  nodeMat.name = `${label}-${mat.name || 'mat'}`;
  return nodeMat;
}

/** The geometry of a mesh where it stands, with position, normal and picture coordinates only. */
export function normalizeMeshPart(mesh: THREE.Mesh): THREE.BufferGeometry {
  const part = floatGeometry(mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone());
  part.applyMatrix4(mesh.matrixWorld);
  if (!part.getAttribute('normal')) part.computeVertexNormals();
  if (!part.getAttribute('uv')) {
    const count = part.getAttribute('position').count;
    part.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const attrName of Object.keys(part.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      part.deleteAttribute(attrName);
    }
  }
  return part;
}

/** The pictures a material shows. */
export function mapsOf(m: THREE.MeshStandardNodeMaterial): (THREE.Texture | null)[] {
  return [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap];
}

/** Disposes source GLTF geometries, materials, skeletons, and any textures not transferred to `keepTextures`. */
export function disposeGltfScene(scene: THREE.Object3D, keepTextures?: ReadonlySet<THREE.Texture>): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  scene.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) obj.skeleton?.dispose();
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geos.add(obj.geometry);
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of list) {
      if (!mat) continue;
      mats.add(mat);
      for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
        if (value instanceof THREE.Texture && !keepTextures?.has(value)) texs.add(value);
      }
    }
  });
  for (const geo of geos) geo.dispose();
  for (const mat of mats) mat.dispose();
  for (const tex of texs) tex.dispose();
}

/** Each station carries its own full-sheet baked material; stationsView groups instances per type. */
export const loadHubStationTemplate = createTemplateCache<HubStationGlbId, StationTemplate>(
  'station',
  (id) =>
    loadStationFile(`assets/props/${id}.glb`).then((gltf) => {
      const keptTextures = new Set<THREE.Texture>();
      const parts: THREE.BufferGeometry[] = [];
      try {
        gltf.scene.updateMatrixWorld(true);
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) meshes.push(obj);
        });
        const [first] = meshes;
        if (!first || meshes.some((m) => m.material !== first.material))
          throw new Error(`${id} needs exactly one material`);
        for (const m of meshes) parts.push(normalizeMeshPart(m));
        const geometry = mergeGeometries(parts, false);
        const material = toNodeMaterial(first.material as THREE.Material, id);
        for (const map of mapsOf(material)) if (map) keptTextures.add(map);
        return { geometry, material };
      } finally {
        for (const part of parts) part.dispose();
        disposeGltfScene(gltf.scene, keptTextures);
      }
    }),
  ({ geometry, material }) => ({ geometry, textures: mapsOf(material), materials: [material] }),
);
