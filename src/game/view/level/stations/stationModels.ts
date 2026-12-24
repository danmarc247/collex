/** The station models of the outposts: which station uses which file, and how a file becomes one geometry. */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { createTemplateCache, floatGeometry } from '../../../../engine/assets';
import type { StationKind } from '../../../../sim/level';

export type HubStationGlbId =
  | 'grit_station_workbench'
  | 'grit_station_telemetry_rack'
  | 'grit_station_salvage_press'
  | 'grit_station_supply_locker';

export type HubOperatorGlbId = 'op_quartermaster' | 'op_optics_tech' | 'op_telemetry_archivist';

export interface HubStationAssetSpec {
  readonly stationGlb: HubStationGlbId;
  /** Who works there, where in the space of the station (+z is its front), and turned how far. */
  readonly operator?: {
    readonly glb: HubOperatorGlbId;
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
  };
}

export const HUB_STATION_ASSETS: Partial<Record<StationKind, HubStationAssetSpec>> = {
  merchant: {
    stationGlb: 'grit_station_supply_locker',
    operator: { glb: 'op_quartermaster', x: -1.32, z: 0.35, yaw: 0.38 },
  },
  gaffer: {
    stationGlb: 'grit_station_workbench',
    operator: { glb: 'op_optics_tech', x: -1.48, z: 0.35, yaw: 0.38 },
  },
  supervisor: {
    stationGlb: 'grit_station_telemetry_rack',
    operator: { glb: 'op_telemetry_archivist', x: -1.48, z: 0.35, yaw: 0.38 },
  },
  vending: { stationGlb: 'grit_station_supply_locker' },
  proptable: { stationGlb: 'grit_station_workbench' },
  dubbing: { stationGlb: 'grit_station_salvage_press' },
};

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
export const loadStationFile = (path: string) => getLoader().loadAsync(runtimeUrlFor(path));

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

function normalizeMeshPart(mesh: THREE.Mesh): THREE.BufferGeometry {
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

/** All four files hold the same pictures in one material, so any number of stations fits into one drawing. */
export const loadHubStationTemplate = createTemplateCache<HubStationGlbId, StationTemplate>(
  'station',
  (id) =>
    loadStationFile(`assets/props/${id}.glb`).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const meshes: THREE.Mesh[] = [];
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.push(obj);
      });
      const [first] = meshes;
      if (!first || meshes.some((m) => m.material !== first.material))
        throw new Error(`${id} needs exactly one material`);
      const parts = meshes.map(normalizeMeshPart);
      const geometry = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      return { geometry, material: toNodeMaterial(first.material as THREE.Material, id) };
    }),
  ({ geometry, material }) => ({ geometry, textures: mapsOf(material), materials: [material] }),
);
