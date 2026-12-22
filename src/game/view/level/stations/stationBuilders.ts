/**
 * Station landmarks: the hub's vendors and a sector's gate and exit, each a clear silhouette
 * with its own light colour so it reads from the top-down camera.
 *
 * merchant: counter under a cyan sign | gaffer: cart of cracked stage lights | supervisor:
 * plexiglass booth with an ultraviolet strip | vending: the machine with a kiosk sign |
 * proptable: workbench with pegboard and task lamp | dubbing: booth with tape reels and an
 * on-air light | gate: big shutter with hazard stripes and an amber beacon | exit: freight lift
 * platform with a pulsing ring (amber closed, green-cyan open).
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { floatGeometry } from '../../../../engine/assets/floatGeometry';
import type { StationKind } from '../../../../sim/level';
import { DETAIL, FX, type PartKit } from '../kit/partKit';
import { C, PROP_BUILDERS } from '../props/propBuilders';

const metal = { roughness: 0.5, metalness: 0.7 };
const ply = { roughness: 0.85, detail: DETAIL.PLYWOOD };

/** Sign board with glowing strokes (abstract glyphs; text is HUD business). */
function sign(k: PartKit, w: number, h: number, x: number, y: number, z: number, hex: number): void {
  k.box(w, h, 0.08, x, y, z, C.darkSteel, metal);
  const strokes = Math.max(3, Math.round(w * 3));
  for (let i = 0; i < strokes; i++) {
    const sx = x - w / 2 + (w / strokes) * (i + 0.5);
    const tall = i % 3 === 1;
    k.box(0.05, tall ? h * 0.6 : h * 0.35, 0.03, sx, y + h * 0.2, z + 0.05, hex, { emissive: 3.2 });
    if (i % 2 === 0) k.box(w / strokes - 0.08, 0.04, 0.03, sx, y + h * 0.2, z + 0.05, hex, { emissive: 3.2 });
  }
  k.box(w, 0.03, 0.03, x, y + 0.04, z + 0.05, hex, { emissive: 2 });
}

function merchant(k: PartKit): void {
  k.box(2.4, 1.05, 0.8, 0, 0, 0.3, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  k.box(2.5, 0.06, 0.9, 0, 1.05, 0.3, C.cream, { roughness: 0.4 });
  k.box(2.4, 2.0, 0.4, 0, 0, -0.7, C.plywoodDark, ply);
  for (let r = 0; r < 3; r++) {
    k.box(2.3, 0.04, 0.4, 0, 0.6 + r * 0.5, -0.55, C.steel, metal);
    for (let i = 0; i < 6; i++)
      k.box(
        0.18,
        0.22,
        0.2,
        -1 + i * 0.4,
        0.64 + r * 0.5,
        -0.5,
        [C.amber, C.crimson, C.olive, C.hazardWhite][(i + r) % 4] ?? C.amber,
        {
          roughness: 0.6,
        },
      );
  }
  sign(k, 2.2, 0.55, 0, 2.3, -0.5, C.cyan);
  for (const x of [-1.15, 1.15]) k.box(0.06, 2.4, 0.06, x, 0, -0.5, C.darkSteel, metal);
}

function gaffer(k: PartKit): void {
  PROP_BUILDERS.cart(k);
  // Cracked stage lights: lamp bodies with dim lenses, one still alive.
  for (let i = 0; i < 3; i++) {
    const x = -0.4 + i * 0.4;
    k.cyl(0.13, 0.15, 0.32, x, 0.66, 0, C.rubber, { roughness: 0.6, rot: [Math.PI / 2 - 0.4, 0, 0] }, 10);
    k.add(new THREE.CircleGeometry(0.12, 10), x, 0.93, 0.13, i === 1 ? C.amber : 0x40342a, {
      emissive: i === 1 ? 2.5 : 0.15,
      fx: i === 1 ? FX.BLINK : FX.NONE,
      rot: [-0.4, 0, 0],
    });
  }
  k.rod([-0.9, 0, 0.8], [-0.9, 1.8, 0.8], 0.025, C.darkSteel, metal, 6);
  k.box(0.6, 0.3, 0.4, -0.9, 0, 0.8, C.amber, { roughness: 0.5, emissive: 0.05 });
  sign(k, 1.2, 0.4, 0.2, 1.6, -0.6, C.amber);
}

function supervisor(k: PartKit): void {
  PROP_BUILDERS.booth(k);
  k.box(0.6, 0.45, 0.06, 0, 1.02, -0.5, C.plastic, { roughness: 0.4 });
  k.panel(0.5, 0.32, 0, 1.25, -0.465, C.uv, { emissive: 1.8, fx: FX.SCREEN });
  sign(k, 1.4, 0.35, 0, 2.35, 0.82, C.uv);
}

function vending(k: PartKit): void {
  PROP_BUILDERS.vending(k);
  sign(k, 0.95, 0.35, 0, 2.3, 0.3, C.magenta);
}

function proptable(k: PartKit): void {
  k.box(2.0, 0.08, 0.9, 0, 0.88, 0, C.plywood, ply);
  for (const x of [-0.9, 0.9])
    for (const z of [-0.38, 0.38]) k.box(0.08, 0.88, 0.08, x, 0, z, C.darkSteel, metal);
  k.box(2.0, 1.2, 0.04, 0, 0.96, -0.45, C.plywoodDark, ply);
  for (let i = 0; i < 9; i++)
    k.box(0.04, 0.3, 0.03, -0.8 + i * 0.2, 1.4 + (i % 2) * 0.2, -0.42, C.steel, metal);
  k.box(0.25, 0.18, 0.2, 0.7, 0.96, 0.15, C.crimson, { roughness: 0.5 });
  k.rod([-0.7, 0.96, 0.1], [-0.6, 1.5, 0.0], 0.02, C.steel, metal, 6);
  k.cyl(0.12, 0.05, 0.14, -0.55, 1.42, 0.05, C.plastic, { roughness: 0.5 }, 10);
  k.add(new THREE.CircleGeometry(0.1, 10), -0.55, 1.41, 0.05, 0xfff0c0, {
    emissive: 3,
    rot: [Math.PI / 2, 0, 0],
  });
  sign(k, 1.0, 0.3, 0, 2.3, -0.45, C.ochre);
}

function dubbing(k: PartKit): void {
  k.box(1.8, 2.3, 1.4, 0, 0, -0.2, 0x26292e, { roughness: 0.9 });
  k.box(1.2, 1.2, 0.04, 0, 0.9, 0.51, C.glass, { roughness: 0.05, emissive: 0.04 });
  // Tape reels on the front panel.
  for (const x of [-0.45, 0.45]) {
    k.add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), x, 0.5, 0.52, C.steel, {
      ...metal,
      rot: [Math.PI / 2, 0, 0],
    });
    k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), x, 0.5, 0.53, C.rubber, {
      rot: [Math.PI / 2, 0, 0],
    });
  }
  k.box(0.5, 0.18, 0.06, 0, 2.35, 0.4, C.red, { emissive: 3.5, fx: FX.BLINK });
  k.box(1.9, 0.08, 1.5, 0, 2.3, -0.2, C.darkSteel, metal);
}

function gate(k: PartKit): void {
  const w = 4.2;
  for (const x of [-w / 2, w / 2])
    k.box(0.35, 3.3, 0.5, x, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  k.box(w + 0.35, 0.5, 0.55, 0, 3.0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  // Corrugated shutter.
  for (let i = 0; i < 14; i++)
    k.box(w - 0.3, 0.16, 0.06, 0, 0.1 + i * 0.21, (i % 2) * 0.03, 0x5a5e62, {
      ...metal,
      detail: DETAIL.RUST,
    });
  // Hazard stripes along the bottom rail.
  for (let i = 0; i < 12; i++)
    k.box(0.32, 0.12, 0.02, -w / 2 + 0.35 + i * 0.32, 0.25, 0.08, i % 2 ? C.hazardYellow : C.rubber, {
      roughness: 0.6,
      rot: [0, 0, 0.5],
    });
  k.cyl(0.14, 0.16, 0.28, 0, 3.5, 0.1, C.amber, { emissive: 4, fx: FX.BEACON, roughness: 0.2 }, 12);
  k.cyl(0.18, 0.18, 0.05, 0, 3.48, 0.1, C.darkSteel, metal, 12);
}

function exit(k: PartKit): void {
  k.box(3.0, 0.12, 3.0, 0, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  for (let i = 0; i < 9; i++) k.box(2.8, 0.02, 0.06, 0, 0.12, -1.2 + i * 0.3, 0x1a1c1f, metal);
  for (const x of [-1.45, 1.45])
    for (const z of [-1.45, 1.45]) k.box(0.14, 3.2, 0.14, x, 0, z, C.hazardYellow, { roughness: 0.5 });
  k.box(3.1, 0.12, 0.14, 0, 3.2, -1.45, C.darkSteel, metal);
  k.box(3.1, 0.12, 0.14, 0, 3.2, 1.45, C.darkSteel, metal);
  k.ring(1.15, 0.05, 0, 0.16, 0, C.amber, { emissive: 4.5, fx: FX.EXIT_RING }, 32);
  k.ring(0.7, 0.025, 0, 0.16, 0, C.amber, { emissive: 3, fx: FX.EXIT_RING }, 24);
  // Chevrons pointing in.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.box(0.35, 0.02, 0.08, Math.sin(a) * 1.35, 0.13, Math.cos(a) * 1.35, C.hazardYellow, {
      emissive: 0.4,
      rot: [0, a, 0],
    });
  }
}

export const STATION_BUILDERS: Record<StationKind, (k: PartKit) => void> = {
  merchant,
  gaffer,
  supervisor,
  vending,
  proptable,
  dubbing,
  gate,
  exit,
};

// ---------------------------------------------------------------------------
// Outpost-04 Hub I (`projection_sanctuary`) Gritty Brutalist Station & Operator GLBs
// ---------------------------------------------------------------------------

export type HubStationGlbId =
  | 'grit_station_workbench'
  | 'grit_station_telemetry_rack'
  | 'grit_station_salvage_press'
  | 'grit_station_supply_locker';

export type HubOperatorGlbId = 'op_quartermaster' | 'op_optics_tech' | 'op_telemetry_archivist';

export interface HubStationAssetSpec {
  readonly stationGlb: HubStationGlbId;
  readonly operatorGlb?: HubOperatorGlbId;
  /** Operator offset in station-local space (+Y up, +Z front). */
  readonly operatorOffset?: readonly [number, number, number];
  /** Operator local yaw in radians around +Y. */
  readonly operatorRotY?: number;
}

export const HUB_I_STATION_ASSETS: Partial<Record<StationKind, HubStationAssetSpec>> = {
  merchant: {
    stationGlb: 'grit_station_supply_locker',
    operatorGlb: 'op_quartermaster',
    operatorOffset: [-1.32, 0, 0.35],
    operatorRotY: 0.38,
  },
  gaffer: {
    stationGlb: 'grit_station_workbench',
    operatorGlb: 'op_optics_tech',
    operatorOffset: [-1.48, 0, 0.35],
    operatorRotY: 0.38,
  },
  supervisor: {
    stationGlb: 'grit_station_telemetry_rack',
    operatorGlb: 'op_telemetry_archivist',
    operatorOffset: [-1.48, 0, 0.35],
    operatorRotY: 0.38,
  },
  vending: {
    stationGlb: 'grit_station_supply_locker',
  },
  proptable: {
    stationGlb: 'grit_station_workbench',
  },
  dubbing: {
    stationGlb: 'grit_station_salvage_press',
  },
};

export interface MergedMeshPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardNodeMaterial;
}

export interface MergedStationTemplate {
  readonly parts: readonly MergedMeshPart[];
  dispose(): void;
}

export interface OperatorTemplate {
  readonly bodyParts: readonly MergedMeshPart[];
  readonly headParts: readonly MergedMeshPart[];
  readonly headPivotY: number;
  dispose(): void;
}

export interface OperatorAnimHandle {
  readonly root: THREE.Group;
  readonly headPivot: THREE.Group;
  readonly phase: number;
}

const DEFAULT_HEAD_PIVOT_Y = 1.48;
const OPERATOR_HEAD_RE = /^(?:head_|glasses_|visor_)/;

let gltfLoader: GLTFLoader | null = null;
const stationTemplateCache = new Map<HubStationGlbId, Promise<MergedStationTemplate | null>>();
const operatorTemplateCache = new Map<HubOperatorGlbId, Promise<OperatorTemplate | null>>();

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

function toNodeMaterial(mat: THREE.Material, label: string): THREE.MeshStandardNodeMaterial {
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

function mergeMeshesByMaterial(meshes: readonly THREE.Mesh[], label: string): MergedMeshPart[] {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const mesh of meshes) {
    if (!mesh.geometry) continue;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat) continue;
    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(normalizeMeshPart(mesh));
  }

  const parts: MergedMeshPart[] = [];
  for (const [srcMat, geos] of buckets) {
    if (geos.length === 0) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    parts.push({
      geometry: merged,
      material: toNodeMaterial(srcMat, label),
    });
  }
  return parts;
}

function disposeMergedParts(parts: readonly MergedMeshPart[]): void {
  for (const part of parts) {
    part.geometry.dispose();
    const m = part.material;
    m.map?.dispose();
    m.normalMap?.dispose();
    m.roughnessMap?.dispose();
    m.metalnessMap?.dispose();
    m.emissiveMap?.dispose();
    m.dispose();
  }
}

/** Loads and caches a merged Hub I gritty station GLB template (`<= 1` draw call per material). */
export function loadHubStationTemplate(id: HubStationGlbId): Promise<MergedStationTemplate | null> {
  let cached = stationTemplateCache.get(id);
  if (!cached) {
    cached = getLoader()
      .loadAsync(runtimeUrlFor(`public/assets/props/${id}.glb`))
      .then((gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
        });
        const parts = mergeMeshesByMaterial(meshes, id);
        if (parts.length === 0) return null;
        return {
          parts,
          dispose() {
            disposeMergedParts(parts);
          },
        };
      })
      .catch(() => null);
    stationTemplateCache.set(id, cached);
  }
  return cached;
}

/** Loads and caches a Hub I operator GLB split into merged body & head-pivot parts. */
export function loadHubOperatorTemplate(id: HubOperatorGlbId): Promise<OperatorTemplate | null> {
  let cached = operatorTemplateCache.get(id);
  if (!cached) {
    cached = getLoader()
      .loadAsync(runtimeUrlFor(`public/assets/characters/${id}.glb`))
      .then((gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const bodyMeshes: THREE.Mesh[] = [];
        const headMeshes: THREE.Mesh[] = [];
        let headPivotY = DEFAULT_HEAD_PIVOT_Y;
        const neckWorld = new THREE.Vector3();

        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          if (mesh.name === 'head_neck') {
            mesh.getWorldPosition(neckWorld);
            if (neckWorld.y > 0.5) headPivotY = neckWorld.y;
          }
          if (OPERATOR_HEAD_RE.test(mesh.name)) {
            headMeshes.push(mesh);
          } else {
            bodyMeshes.push(mesh);
          }
        });

        const bodyParts = mergeMeshesByMaterial(bodyMeshes, `${id}-body`);
        const headParts = mergeMeshesByMaterial(headMeshes, `${id}-head`);
        for (const headPart of headParts) {
          headPart.geometry.translate(0, -headPivotY, 0);
          headPart.geometry.computeBoundingSphere();
        }
        if (bodyParts.length === 0 && headParts.length === 0) return null;

        return {
          bodyParts,
          headParts,
          headPivotY,
          dispose() {
            disposeMergedParts(bodyParts);
            disposeMergedParts(headParts);
          },
        };
      })
      .catch(() => null);
    operatorTemplateCache.set(id, cached);
  }
  return cached;
}

/** Instantiates a lightweight station group sharing the cached template geometry and material. */
export function instantiateStationGroup(template: MergedStationTemplate, kind: StationKind): THREE.Group {
  const group = new THREE.Group();
  group.name = `station-${kind}-glb`;
  for (const part of template.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
  }
  return group;
}

/** Instantiates an animated operator rig sharing cached body & head geometries and materials. */
export function instantiateOperatorRig(
  template: OperatorTemplate,
  id: HubOperatorGlbId,
  phase: number,
): OperatorAnimHandle {
  const root = new THREE.Group();
  root.name = `operator-${id}`;
  for (const part of template.bodyParts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh);
  }

  const headPivot = new THREE.Group();
  headPivot.name = `operator-head-${id}`;
  headPivot.position.set(0, template.headPivotY, 0);
  for (const part of template.headParts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    headPivot.add(mesh);
  }
  root.add(headPivot);

  return { root, headPivot, phase };
}

/** Disposes all cached Hub I station and operator templates and clears the loader caches. */
export function disposeHubStationAssetCache(): void {
  const stationEntries = [...stationTemplateCache.values()];
  const operatorEntries = [...operatorTemplateCache.values()];
  stationTemplateCache.clear();
  operatorTemplateCache.clear();
  for (const p of stationEntries) void p.then((tpl) => tpl?.dispose());
  for (const p of operatorEntries) void p.then((tpl) => tpl?.dispose());
}
