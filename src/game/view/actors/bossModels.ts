/**
 * WebGPU loader for the boss models (`public/assets/bosses/*.glb`) named in ./bossSpecs.ts.
 *
 * Shares cached `BufferGeometry` and `MeshStandardNodeMaterial` instances across clones so spawning
 * a boss incurs zero per-spawn GPU buffer allocations.
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import type { TilesetId } from '../level/tilesets';
import { shadeBoss } from './bossShading';
import { type BossArchetypeId, type BossModelSpec, bossSpecForTileset } from './bossSpecs';

export * from './bossSpecs';

export interface BossModelTemplate {
  readonly spec: BossModelSpec;
  readonly root: THREE.Group;
  /** Idle, Walk, Run, Attack, Hit_A and Death_A (./bossMotion.ts). */
  readonly clips: readonly THREE.AnimationClip[];
  dispose(): void;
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

function toNodeMaterial(mat: THREE.Material, spec: BossModelSpec): THREE.MeshStandardNodeMaterial {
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
  shadeBoss(nodeMat, spec);
  nodeMat.name = `boss-webgpu-${mat.name || 'mat'}`;
  return nodeMat;
}

function normalizeBossScene(
  scene: THREE.Group,
  clips: readonly THREE.AnimationClip[],
  spec: BossModelSpec,
): BossModelTemplate {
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
          converted = toNodeMaterial(orig, spec);
          ownedMats.set(orig, converted);
        }
        return converted;
      });
    } else if (mesh.material) {
      let converted = ownedMats.get(mesh.material);
      if (!converted) {
        converted = toNodeMaterial(mesh.material, spec);
        ownedMats.set(mesh.material, converted);
      }
      mesh.material = converted;
    }
    mesh.userData.flash = 0;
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
    // Every part is culled with the whole figure: a raised arm leaves the bounds of its own rest pose.
    const body = new THREE.Sphere(center, size.length() * 0.75);
    const toMesh = new THREE.Matrix4();
    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh)
        o.boundingSphere = body.clone().applyMatrix4(toMesh.copy(o.matrixWorld).invert());
    });
  }
  root.add(model);

  return {
    spec,
    root,
    clips,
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
      .then((gltf) => normalizeBossScene(gltf.scene, gltf.animations, spec))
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
