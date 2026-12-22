/**
 * Sector Boss GLB Registry & WebGPU Loader Adapter (`public/assets/bosses/*.glb`).
 *
 * Maps every `SectorIndex` (1..5, plus `wet_room_finale` -> `boss_06_pale_sovereign`) and
 * all 21 `TilesetId`s to their forged Meshopt-compressed GLB archetype, hard sci-fi display title,
 * target height (`2.65–3.2 m`), and `DESIGN.md` accent color.
 *
 * Shares cached `BufferGeometry` and `MeshStandardNodeMaterial` instances across clones so spawning
 * a boss incurs zero per-spawn GPU buffer allocations.
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import { SECTORS, type SectorIndex, type TilesetId } from '../level/tilesets';

export type BossArchetypeId =
  | 'boss_01_ochre_sovereign'
  | 'boss_02_cobalt_leviathan'
  | 'boss_03_chrome_dreadnought'
  | 'boss_04_ink_colossus'
  | 'boss_05_masked_wraith'
  | 'boss_06_pale_sovereign';

export interface BossModelSpec {
  readonly id: BossArchetypeId;
  /** Exact repository-relative GLB path (`public/assets/bosses/*.glb`). */
  readonly glbPath: `public/assets/bosses/${BossArchetypeId}.glb`;
  /** Display title (100% hard sci-fi). */
  readonly title: string;
  /** Target vertical height in metres (`2.65–3.2`). */
  readonly targetHeight: number;
  /** Accent color hex integer from `DESIGN.md` (`colors.accent`). */
  readonly accentColor: number;
}

export interface BossModelTemplate {
  readonly spec: BossModelSpec;
  readonly root: THREE.Group;
  dispose(): void;
}

const ARCHETYPE_SPECS: Record<BossArchetypeId, BossModelSpec> = {
  boss_01_ochre_sovereign: {
    id: 'boss_01_ochre_sovereign',
    glbPath: 'public/assets/bosses/boss_01_ochre_sovereign.glb',
    title: 'OCHRE SOVEREIGN',
    targetHeight: 2.75,
    accentColor: 0xc8a258,
  },
  boss_02_cobalt_leviathan: {
    id: 'boss_02_cobalt_leviathan',
    glbPath: 'public/assets/bosses/boss_02_cobalt_leviathan.glb',
    title: 'COBALT LEVIATHAN',
    targetHeight: 2.85,
    accentColor: 0x18e0d0,
  },
  boss_03_chrome_dreadnought: {
    id: 'boss_03_chrome_dreadnought',
    glbPath: 'public/assets/bosses/boss_03_chrome_dreadnought.glb',
    title: 'CHROME DREADNOUGHT',
    targetHeight: 3.05,
    accentColor: 0xff2442,
  },
  boss_04_ink_colossus: {
    id: 'boss_04_ink_colossus',
    glbPath: 'public/assets/bosses/boss_04_ink_colossus.glb',
    title: 'INK COLOSSUS',
    targetHeight: 2.95,
    accentColor: 0xb088ff,
  },
  boss_05_masked_wraith: {
    id: 'boss_05_masked_wraith',
    glbPath: 'public/assets/bosses/boss_05_masked_wraith.glb',
    title: 'MASKED WRAITH',
    targetHeight: 2.8,
    accentColor: 0xffb347,
  },
  boss_06_pale_sovereign: {
    id: 'boss_06_pale_sovereign',
    glbPath: 'public/assets/bosses/boss_06_pale_sovereign.glb',
    title: 'PALE SOVEREIGN',
    targetHeight: 3.2,
    accentColor: 0xd4f4ff,
  },
};

const BY_SECTOR: Record<SectorIndex, BossModelSpec> = {
  0: ARCHETYPE_SPECS.boss_01_ochre_sovereign,
  1: ARCHETYPE_SPECS.boss_01_ochre_sovereign,
  2: ARCHETYPE_SPECS.boss_02_cobalt_leviathan,
  3: ARCHETYPE_SPECS.boss_03_chrome_dreadnought,
  4: ARCHETYPE_SPECS.boss_04_ink_colossus,
  5: ARCHETYPE_SPECS.boss_05_masked_wraith,
};

function buildTilesetBossMap(): Record<TilesetId, BossModelSpec> {
  const map = {} as Record<TilesetId, BossModelSpec>;
  for (const group of SECTORS) {
    const spec = BY_SECTOR[group.sector];
    map[group.hub] = spec;
    for (const zone of group.zones) {
      map[zone] = spec;
    }
    if (group.finale) {
      map[group.finale] = ARCHETYPE_SPECS.boss_06_pale_sovereign;
    }
  }
  return map;
}

/**
 * Registry mapping every `SectorIndex` (`0..5`) and all 21 `TilesetId`s
 * (including `wet_room_finale` -> `boss_06_pale_sovereign`) to its boss GLB spec.
 */
export const BOSS_MODELS: Readonly<Record<SectorIndex | TilesetId, BossModelSpec>> = {
  ...BY_SECTOR,
  ...buildTilesetBossMap(),
};

/** Pure selector returning the boss GLB spec for any regional tileset. */
export function bossSpecForTileset(tilesetId: TilesetId): BossModelSpec {
  return BOSS_MODELS[tilesetId] ?? BY_SECTOR[1];
}

/** Pure selector returning the boss GLB spec for a sector index. */
export function bossSpecForSector(sector: SectorIndex): BossModelSpec {
  return BY_SECTOR[sector] ?? BY_SECTOR[1];
}

// ---------------------------------------------------------------------------
// Lazy WebGPU-safe GLB Loader Adapter
// ---------------------------------------------------------------------------

let gltfLoader: GLTFLoader | null = null;
const bossCache = new Map<BossArchetypeId, Promise<BossModelTemplate | null>>();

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

function toNodeMaterial(mat: THREE.Material): THREE.MeshStandardNodeMaterial {
  const m = mat as THREE.MeshStandardMaterial;
  const nodeMat = new THREE.MeshStandardNodeMaterial({
    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
    map: m.map ?? null,
    normalMap: m.normalMap ?? null,
    roughness: typeof m.roughness === 'number' ? m.roughness : 0.5,
    metalness: typeof m.metalness === 'number' ? m.metalness : 0.25,
    emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 1,
    transparent: m.transparent ?? false,
    alphaTest: m.alphaTest ?? 0,
    side: m.side ?? THREE.FrontSide,
  });
  nodeMat.name = `boss-webgpu-${mat.name || 'mat'}`;
  return nodeMat;
}

function normalizeBossScene(scene: THREE.Group, spec: BossModelSpec): BossModelTemplate {
  const root = new THREE.Group();
  root.name = spec.id;

  const model = scene;
  model.updateMatrixWorld(true);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>();

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) ownedGeos.push(mesh.geometry);
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((orig) => {
        let converted = ownedMats.get(orig);
        if (!converted) {
          converted = toNodeMaterial(orig);
          ownedMats.set(orig, converted);
        }
        return converted;
      });
    } else if (mesh.material) {
      let converted = ownedMats.get(mesh.material);
      if (!converted) {
        converted = toNodeMaterial(mesh.material);
        ownedMats.set(mesh.material, converted);
      }
      mesh.material = converted;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });

  const box = new THREE.Box3().setFromObject(model);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = spec.targetHeight / Math.max(0.1, size.y);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    model.scale.setScalar(scale);
  }
  root.add(model);

  return {
    spec,
    root,
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats.values()) m.dispose();
    },
  };
}

/** Loads and caches a boss GLB template by spec, converting materials to WebGPU-safe node materials. */
export function loadBossModel(spec: BossModelSpec): Promise<BossModelTemplate | null> {
  let cached = bossCache.get(spec.id);
  if (!cached) {
    cached = getLoader()
      .loadAsync(runtimeUrlFor(spec.glbPath))
      .then((gltf) => normalizeBossScene(gltf.scene, spec))
      .catch(() => null);
    bossCache.set(spec.id, cached);
  }
  return cached;
}

/** Loads and caches the boss GLB template assigned to a regional tileset. */
export function loadBossModelForTileset(tilesetId: TilesetId): Promise<BossModelTemplate | null> {
  return loadBossModel(bossSpecForTileset(tilesetId));
}

/**
 * Clones a cached boss template, sharing geometries and materials. The copy gets its own skeleton:
 * with `Object3D.clone` it would keep the template's bones and be drawn at the world origin. Taking
 * the copy out of the scene frees its bone textures; three.js makes new ones if it comes back.
 */
export function cloneBossModel(template: BossModelTemplate): THREE.Group {
  const copy = SkeletonUtils.clone(template.root) as THREE.Group;
  copy.addEventListener('removed', () => {
    copy.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    });
  });
  return copy;
}

/** Disposes all cached boss GLB templates and clears the loader cache. */
export function disposeBossModelCache(): void {
  const entries = [...bossCache.values()];
  bossCache.clear();
  for (const p of entries) {
    void p.then((tpl) => tpl?.dispose());
  }
}
