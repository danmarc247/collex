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
import { loadPackedGltf } from '../../../engine/assets';
import {
  type AssetScope,
  estimateGeometryVramBytes,
  estimateTextureVramBytes,
} from '../../../engine/assets/memoryBudget';
import { activeAssetScope, residencyTracker } from '../../../engine/assets/residency';
import { addContour } from '../ink/contour';
import { twoFinishes } from '../ink/finishes';
import { type BossMaps, loadBossMaps } from './bossMaps';
import { shadeBoss } from './bossShading';
import type { BossArchetypeId, BossModelSpec } from './bossSpecs';
import { PIECE } from './pieceSurface';
import { bossSkinFiles, type FigureSkin, loadSkin } from './skin/maps';
import { SKIN } from './skin/surface';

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

interface BossCacheEntry {
  scope: AssetScope | undefined;
  promise: Promise<BossModelTemplate | null>;
}

let gltfLoader: GLTFLoader | null = null;
/** By `bossKey`. */
const bossCache = new Map<string, BossCacheEntry>();
const bossKey = (id: BossArchetypeId, detail: boolean) => `character:boss:${id}${detail ? '' : ':plain'}`;

residencyTracker.registerAbandoner((active) => {
  for (const entry of bossCache.values()) {
    if (entry.scope !== 'core' && entry.scope !== active) entry.scope = undefined;
  }
});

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

function toNodeMaterial(
  mat: THREE.Material,
  spec: BossModelSpec,
  skin: FigureSkin | null,
  coat: BossMaps | null,
): THREE.MeshStandardNodeMaterial {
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

  shadeBoss(nodeMat, spec, m.vertexColors, skin, coat);
  nodeMat.name = `boss-webgpu-${mat.name || 'mat'}`;
  return nodeMat;
}

function estimateBossBytes(
  geometries: ReadonlySet<THREE.BufferGeometry>,
  textures: ReadonlySet<THREE.Texture>,
): number {
  const seenBuffers = new Set<ArrayBufferView>();
  let geoBytes = 0;
  for (const geo of geometries) {
    if (geo.index?.array && !seenBuffers.has(geo.index.array)) {
      seenBuffers.add(geo.index.array);
      geoBytes += geo.index.array.byteLength;
    }
    for (const attr of Object.values(geo.attributes)) {
      if (!attr) continue;
      const arr = 'data' in attr ? attr.data?.array : 'array' in attr ? attr.array : undefined;
      if (arr && !seenBuffers.has(arr)) {
        seenBuffers.add(arr);
        geoBytes += arr.byteLength;
      }
    }
  }
  let total = estimateGeometryVramBytes(geoBytes);
  for (const tex of textures) {
    const img = tex.image as { width?: number; height?: number } | undefined;
    const w = typeof img?.width === 'number' ? img.width : 0;
    const h = typeof img?.height === 'number' ? img.height : 0;
    total += estimateTextureVramBytes(w, h, tex.generateMipmaps !== false);
  }
  return total;
}

/** Puts the finish of a boss file where the shared surface of the enemies looks for it (./pieceSurface.ts). */
function readFinish(geometry: THREE.BufferGeometry): void {
  const finish = geometry.getAttribute('_finish');
  if (!finish) return;
  geometry.setAttribute(PIECE.finish, finish);
  geometry.deleteAttribute('_finish');
  const skin = geometry.getAttribute('_skin');
  if (skin) {
    geometry.setAttribute(SKIN, skin);
    geometry.deleteAttribute('_skin');
  }
  twoFinishes(geometry, { name: PIECE.finish });
}

function normalizeBossScene(
  scene: THREE.Group,
  clips: readonly THREE.AnimationClip[],
  spec: BossModelSpec,
  skin: FigureSkin | null,
  coat: BossMaps | null,
): { template: BossModelTemplate; estimatedBytes: number } {
  const root = new THREE.Group();
  root.name = spec.id;

  const model = scene;
  model.updateMatrixWorld(true);

  const ownedGeos = new Set<THREE.BufferGeometry>();
  const ownedMats = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>();

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) {
      ownedGeos.add(mesh.geometry);
      readFinish(mesh.geometry);
    }
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((orig) => {
        let converted = ownedMats.get(orig);
        if (!converted) {
          converted = toNodeMaterial(orig, spec, skin, coat);
          ownedMats.set(orig, converted);
        }
        return converted;
      });
    } else if (mesh.material) {
      let converted = ownedMats.get(mesh.material);
      if (!converted) {
        converted = toNodeMaterial(mesh.material, spec, skin, coat);
        ownedMats.set(mesh.material, converted);
      }
      mesh.material = converted;
    }
    mesh.userData.flash = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });

  // Dispose replaced GLTF materials and any source textures not kept by the converted node materials.
  const keptTextures = new Set<THREE.Texture>();
  for (const m of ownedMats.values()) {
    if (m.map) keptTextures.add(m.map);
    if (m.normalMap) keptTextures.add(m.normalMap);
  }
  const droppedTextures = new Set<THREE.Texture>();
  for (const orig of ownedMats.keys()) {
    for (const value of Object.values(orig as unknown as Record<string, unknown>)) {
      if (value instanceof THREE.Texture && !keptTextures.has(value)) droppedTextures.add(value);
    }
    orig.dispose();
  }
  for (const tex of droppedTextures) tex.dispose();

  const box = new THREE.Box3().setFromObject(model);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = spec.targetHeight / Math.max(0.1, size.y);
    // It stands on its own feet: a heavy arm or a long back must not push the body off its place.
    model.position.set(0, -box.min.y * scale, 0);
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
  root.updateMatrixWorld(true);

  if (skin) for (const own of [skin.normal, skin.mask]) keptTextures.add(own);
  if (coat) for (const own of [coat.color, coat.orm, coat.normal]) keptTextures.add(own);
  const estimatedBytes = estimateBossBytes(ownedGeos, keptTextures);
  let disposed = false;

  return {
    estimatedBytes,
    template: {
      spec,
      root,
      clips,
      dispose() {
        if (disposed) return;
        disposed = true;
        root.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) o.skeleton?.dispose();
        });
        for (const g of ownedGeos) g.dispose();
        for (const tex of keptTextures) tex.dispose();
        for (const m of ownedMats.values()) m.dispose();
      },
    },
  };
}

/**
 * Loads and caches a boss GLB template by spec under `residencyTracker`, converting materials to WebGPU node materials.
 * `detail`: with its maps, if it has any. The low tiers do without.
 */
export function loadBossModel(spec: BossModelSpec, detail = true): Promise<BossModelTemplate | null> {
  const scope: AssetScope = activeAssetScope() ?? 'core';
  const key = bossKey(spec.id, detail);
  const existing = bossCache.get(key);
  if (existing) {
    if (existing.scope !== 'core') existing.scope = scope;
    if (residencyTracker.touch(key)) residencyTracker.setScope(key, existing.scope);
    return existing.promise;
  }

  const forget = () => {
    if (bossCache.get(key) === entry) bossCache.delete(key);
  };
  const maps =
    spec.textured && detail
      ? loadSkin(spec.id, bossSkinFiles(spec.id)).catch((error) => {
          console.warn(`The maps of ${spec.id} did not load, it is drawn without`, error);
          return null;
        })
      : Promise.resolve(null);
  const paint = spec.painted
    ? loadBossMaps(spec.id, detail ? undefined : 512).catch((error) => {
        console.warn(`The maps of ${spec.id} did not load, it is drawn without`, error);
        return null;
      })
    : Promise.resolve(null);
  const promise = Promise.all([loadPackedGltf(getLoader(), runtimeUrlFor(spec.glbPath)), maps, paint])
    .then(([gltf, skin, coat]) => {
      const { template, estimatedBytes } = normalizeBossScene(gltf.scene, gltf.animations, spec, skin, coat);
      if (entry.scope === undefined) {
        forget();
        template.dispose();
        return null;
      }
      residencyTracker.register({
        key,
        kind: 'character',
        scope: entry.scope,
        estimatedBytes,
        dispose() {
          forget();
          template.dispose();
        },
      });
      return template;
    })
    .catch(() => {
      forget();
      return null;
    });
  const entry: BossCacheEntry = { scope, promise };
  bossCache.set(key, entry);
  return promise;
}

/**
 * Clones a cached boss template, sharing geometries and materials. The copy gets its own skeleton:
 * with `Object3D.clone` it would keep the template's bones and be drawn at the world origin. Taking
 * the copy out of the scene frees its bone textures; three.js makes new ones if it comes back.
 */
export function cloneBossModel(template: BossModelTemplate): THREE.Group {
  const copy = SkeletonUtils.clone(template.root) as THREE.Group;
  const parts: THREE.Mesh[] = [];
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o);
  });
  const metres = template.root.children[0]?.scale.y ?? 1;
  for (const part of parts) addContour(part, metres);
  copy.addEventListener('removed', () => {
    copy.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    });
  });
  return copy;
}

/** Disposes all cached boss GLB templates and clears the loader cache. */
export function disposeBossModelCache(): void {
  const entries = [...bossCache.entries()];
  bossCache.clear();
  for (const [key, entry] of entries) {
    entry.scope = undefined;
    residencyTracker.remove(key);
    void entry.promise.then((tpl) => tpl?.dispose());
  }
}
