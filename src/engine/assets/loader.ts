import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { registerAssetLoaderStatsProvider } from '../libraryProfiler';
import type { TierName } from '../quality';
import { createAssetCache } from './assetCache';
import { floatGeometry } from './floatGeometry';
import { estimateGeometryBytes, estimateTextureBytes } from './gpuBytes';
import { KIT_DETAILS } from './kitDetails';
import { getKtx2Loader, shouldUseKtx2Textures, toKtx2Path } from './ktx2';
import { ANIMS, CHARACTERS, type CharacterId, SURFACES, type SurfaceId } from './manifest';
import type { AssetMemoryStats, AssetScope, EvictionResult } from './memoryBudget';
import { loadPackedGltf } from './packedGltf';
import { activeAssetScope, residencyTracker, selectAssetScope } from './residency';
import { SURFACE_MEAN_COLORS } from './surfaceMeans';

export type { AssetMemoryStats, AssetScope, EvictionResult } from './memoryBudget';

const url = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export interface SurfaceMaps {
  color: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture;
  /** Mask of glowing marks, for the few sets that have one. */
  emissive?: THREE.Texture;
  /** Metres covered by one repeat. */
  tile: number;
}

export interface CharacterTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  height: number;
}

export interface PropTemplate {
  geometry: THREE.BufferGeometry;
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  metalnessMap: THREE.Texture | null;
  emissiveMap: THREE.Texture | null;
  roughness: number;
  metalness: number;
}

const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let attachedKtx2Loader: KTX2Loader | null = null;

function getGltfLoader(): GLTFLoader {
  const ktx2 = getKtx2Loader();
  if (ktx2 && ktx2 !== attachedKtx2Loader) {
    gltfLoader.setKTX2Loader(ktx2);
    attachedKtx2Loader = ktx2;
  }
  return gltfLoader;
}

const textureLoader = new THREE.TextureLoader();

const surfaces = createAssetCache<SurfaceId, SurfaceMaps>(residencyTracker, 'surface');
const characters = createAssetCache<CharacterId, CharacterTemplate>(residencyTracker, 'character');
const anims = createAssetCache<string, THREE.AnimationClip[]>(residencyTracker, 'anim');
const propCache = createAssetCache<string, PropTemplate | null>(residencyTracker, 'prop', () => null);

const CORE_PINNED_SURFACES = new Set<SurfaceId>(['concrete_wall', 'rust']);
const CORE_PINNED_CHARACTERS = new Set<string>(['auditor', 'hero', 'player']);
const CORE_PINNED_ANIMS = new Set<string>([CHARACTERS.auditor.anim]);

function resolveSurfaceScope(id: SurfaceId, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_SURFACES.has(id)) return 'core';
  return scope ?? activeAssetScope() ?? 'core';
}

function resolveCharacterScope(id: CharacterId, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_CHARACTERS.has(id)) return 'core';
  return scope ?? activeAssetScope() ?? 'core';
}

function resolveAnimScope(family: string, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_ANIMS.has(family)) return 'core';
  return scope ?? activeAssetScope() ?? 'core';
}

function collectPropMaps(prop: PropTemplate): Set<THREE.Texture> {
  const uniqueMaps = new Set<THREE.Texture>();
  for (const m of [prop.map, prop.normalMap, prop.roughnessMap, prop.metalnessMap, prop.emissiveMap]) {
    if (m) uniqueMaps.add(m);
  }
  return uniqueMaps;
}

function collectSceneResources(scene: THREE.Object3D): {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
} {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      materials.add(mat);
      for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });

  return { geometries, materials, textures };
}

function estimateSceneBytes(scene: THREE.Object3D, fallbackBytes: number): number {
  const { geometries, textures } = collectSceneResources(scene);
  let total = 0;
  for (const geo of geometries) total += estimateGeometryBytes(geo);
  for (const tex of textures) total += estimateTextureBytes(tex);
  return total > 0 ? total : Math.max(0, Math.round(fallbackBytes));
}

function estimateAnimBytes(clips: THREE.AnimationClip[], fallbackBytes: number): number {
  let trackBytes = 0;
  for (const clip of clips) {
    for (const track of clip.tracks) {
      if (track.times?.byteLength) trackBytes += track.times.byteLength;
      if (track.values?.byteLength) trackBytes += track.values.byteLength;
    }
  }
  return trackBytes > 0 ? trackBytes : Math.max(0, Math.round(fallbackBytes));
}

/** Mounting a level always selects its budget. Only a scope transition releases old assets. */
export function activateLevelAssets(scope: AssetScope, tier: TierName): void {
  const previous = activeAssetScope();
  setAssetMemoryTier(tier);
  setActiveAssetScope(scope);
  if (previous !== undefined && previous !== scope) {
    evictInactiveSectorAssets(scope);
    enforceAssetMemoryBudget(scope);
  }
}

/** Tags subsequent asset loads with the active Sector scope unless overridden or core-pinned. */
export function setActiveAssetScope(scope: AssetScope): void {
  selectAssetScope(scope);
}

/** Evicts and disposes all non-core assets outside the given active Sector scope. */
export function evictInactiveSectorAssets(activeScope: AssetScope): EvictionResult {
  const result = residencyTracker.evictInactiveScopes(activeScope);
  for (const cache of [surfaces, characters, anims, propCache]) cache.abandonInactive(activeScope);
  residencyTracker.abandonInactiveCaches(activeScope);
  return result;
}

/** Enforces the active tier VRAM budget, evicting inactive scopes first and LRU non-core entries if needed. */
export function enforceAssetMemoryBudget(activeScope: AssetScope): EvictionResult {
  return residencyTracker.enforceBudget(activeScope);
}

/** Returns current GPU asset residency accounting and eviction counters. */
export function getAssetMemoryStats(): AssetMemoryStats {
  return residencyTracker.getStats();
}

registerAssetLoaderStatsProvider(getAssetMemoryStats);

/** Updates the quality tier used for VRAM budget calculations without clearing tracked entries. */
export function setAssetMemoryTier(tier: TierName): void {
  residencyTracker.setTier(tier);
}

async function texture(path: string, srgb: boolean): Promise<THREE.Texture> {
  let tex: THREE.Texture | null = null;
  const ktx2Loader = shouldUseKtx2Textures() ? getKtx2Loader() : null;
  const ktx2Path = ktx2Loader ? toKtx2Path(path) : null;
  if (ktx2Loader && ktx2Path) {
    try {
      tex = await ktx2Loader.loadAsync(url(ktx2Path));
    } catch {
      tex = null;
    }
  }
  if (!tex) {
    tex = await textureLoader.loadAsync(url(path));
    // Surface WebPs and KTX2s store identical rows. Mixed fallback must sample the same texel.
    tex.flipY = false;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** PBR maps of one surface set. Cached; colour is sRGB, normal and ORM are data. */
export function loadSurface(id: SurfaceId, scope?: AssetScope): Promise<SurfaceMaps> {
  return surfaces.load(id, resolveSurfaceScope(id, scope), async () => {
    const s = SURFACES[id];
    const maps = [
      texture(s.color, true),
      texture(s.normal, false),
      texture(s.orm, false),
      ...(s.emissive ? [texture(s.emissive, false)] : []),
    ] as const;
    const [color, normal, orm, emissive] = await Promise.all(maps).catch((error) => {
      // Report failure immediately, including when another map is still downloading.
      for (const map of maps)
        void map.then(
          (tex) => tex.dispose(),
          () => {},
        );
      throw error;
    });
    const precomputedMean = SURFACE_MEAN_COLORS[id];
    if (precomputedMean) {
      color.userData = { ...color.userData, meanColor: precomputedMean };
    }
    const loaded = emissive ? [color, normal, orm, emissive] : [color, normal, orm];
    const bytes = loaded.reduce((sum, tex) => sum + estimateTextureBytes(tex), 0);
    return {
      value: { color, normal, orm, emissive, tile: s.tile },
      estimatedBytes: bytes,
      dispose() {
        for (const tex of loaded) tex.dispose();
      },
    };
  });
}

type KitDetail = Pick<SurfaceMaps, 'color' | 'tile'>;
const details = createAssetCache<string, KitDetail>(residencyTracker, 'surface');

function loadDetail(id: SurfaceId): Promise<KitDetail> {
  return details.load(`kit:${id}`, 'core', async () => {
    const { color: path, tile } = SURFACES[id];
    const color = await texture(path, true);
    color.userData.meanColor = SURFACE_MEAN_COLORS[id];
    return {
      value: { color, tile },
      estimatedBytes: estimateTextureBytes(color),
      dispose: () => color.dispose(),
    };
  });
}

export async function loadKitDetails() {
  const [rust, plastic] = await Promise.all([loadDetail(KIT_DETAILS.rust), loadDetail(KIT_DETAILS.plastic)]);
  return { rust, plastic };
}

/** Warm the shared rigs and kit colours. The level selects its own complete floor and wall sets. */
export function preloadCoreAssets(): void {
  for (const id of Object.keys(CHARACTERS) as CharacterId[]) loadCharacter(id, 'core').catch(() => {});
  loadKitDetails().catch(() => {});
}

/** Shared animation clips of one rig family. Cached and tracked by AssetResidencyTracker. */
export function loadAnim(family: string, scope?: AssetScope): Promise<THREE.AnimationClip[]> {
  return anims.load(family, resolveAnimScope(family, scope), async () => {
    const a = ANIMS[family];
    if (!a) throw new Error(`unknown animation family: ${family}`);
    const { animations } = await loadPackedGltf(getGltfLoader(), url(a.file));
    return { value: animations, estimatedBytes: estimateAnimBytes(animations, a.bytes) };
  });
}

function disposeScene(scene: THREE.Object3D): void {
  const { geometries, materials, textures } = collectSceneResources(scene);
  for (const geo of geometries) geo.dispose();
  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
}

/** Mesh template plus the shared clips of its rig family. Cached; clone with cloneCharacter(). */
export function loadCharacter(id: CharacterId, scope?: AssetScope): Promise<CharacterTemplate> {
  const targetScope = resolveCharacterScope(id, scope);
  const c = CHARACTERS[id];
  const cached = characters.get(id, targetScope);
  if (cached) {
    anims.get(c.anim, resolveAnimScope(c.anim, targetScope));
    return cached;
  }
  return characters.load(id, targetScope, async () => {
    const model = loadPackedGltf(getGltfLoader(), url(c.file));
    const [{ scene }, clips] = await Promise.all([model, loadAnim(c.anim, targetScope)]).catch((error) => {
      // Only the model belongs to this request. Other characters share the clips.
      void model.then(
        ({ scene }) => disposeScene(scene),
        () => {},
      );
      throw error;
    });
    return {
      value: { scene, clips, height: c.height },
      estimatedBytes: estimateSceneBytes(scene, c.bytes),
      dispose: () => disposeScene(scene),
    };
  });
}

/** Loads a static prop GLB from public/assets/props/, merges sub-meshes, normalises pivot to ground centre, and scales to targetHeight. */
export function loadPropModel(
  name: string,
  targetHeight: number,
  scope?: AssetScope,
): Promise<PropTemplate | null> {
  const key = `${name}:${targetHeight}`;
  return propCache.load(key, scope ?? activeAssetScope() ?? 'core', () =>
    loadPackedGltf(getGltfLoader(), url(`assets/props/${name}.glb`))
      .then((g) => {
        let retainedMaps: Set<THREE.Texture> | null = null;
        try {
          g.scene.updateMatrixWorld(true);
          const meshes: THREE.Mesh[] = [];
          g.scene.traverse((o) => {
            if (o instanceof THREE.Mesh && o.geometry) meshes.push(o);
          });
          if (meshes.length === 0) return { value: null, estimatedBytes: 0 };

          let geo: THREE.BufferGeometry | null = null;
          if (meshes.length === 1) {
            const single = meshes[0] as THREE.Mesh;
            geo = floatGeometry(single.geometry.clone());
            geo.applyMatrix4(single.matrixWorld);
            if (!geo.getAttribute('normal')) geo.computeVertexNormals();
            if (geo.hasAttribute('_pbr') && geo.hasAttribute('_emissive') && geo.hasAttribute('color')) {
              geo.setAttribute('aPbr', geo.getAttribute('_pbr'));
              geo.setAttribute('aEmissive', geo.getAttribute('_emissive'));
            }
            for (const attrName of Object.keys(geo.attributes)) {
              if (geo.hasAttribute('aPbr') && ['aPbr', 'aEmissive', 'color'].includes(attrName)) continue;
              if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
                geo.deleteAttribute(attrName);
              }
            }
          } else {
            const parts: THREE.BufferGeometry[] = [];
            for (const mesh of meshes) {
              const part = floatGeometry(
                mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(),
              );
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
              parts.push(part);
            }
            geo = mergeGeometries(parts, false);
            for (const part of parts) part.dispose();
          }
          if (!geo) return { value: null, estimatedBytes: 0 };

          geo.computeBoundingBox();
          const box = geo.boundingBox;
          if (box) {
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const scale = targetHeight / Math.max(0.1, size.y);
            geo.translate(-center.x, -box.min.y, -center.z);
            geo.scale(scale, scale, scale);
          }
          geo.computeBoundingSphere();

          let chosenMat: THREE.MeshStandardMaterial | null = null;
          for (const mesh of meshes) {
            const raw = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            if (!raw) continue;
            const std = raw as THREE.MeshStandardMaterial;
            if (!chosenMat) chosenMat = std;
            if (std.map || std.normalMap || std.roughnessMap) {
              chosenMat = std;
              break;
            }
          }
          const map = chosenMat?.map ?? null;
          const normalMap = chosenMat?.normalMap ?? null;
          const roughnessMap = chosenMat?.roughnessMap ?? null;
          const metalnessMap = chosenMat?.metalnessMap ?? null;
          const emissiveMap = chosenMat?.emissiveMap ?? null;
          const roughness = typeof chosenMat?.roughness === 'number' ? chosenMat.roughness : 0.78;
          const metalness = typeof chosenMat?.metalness === 'number' ? chosenMat.metalness : 0.25;
          const template: PropTemplate = {
            geometry: geo,
            map,
            normalMap,
            roughnessMap,
            metalnessMap,
            emissiveMap,
            roughness,
            metalness,
          };
          const uniqueMaps = collectPropMaps(template);
          retainedMaps = uniqueMaps;
          let estimatedBytes = estimateGeometryBytes(geo);
          for (const m of uniqueMaps) estimatedBytes += estimateTextureBytes(m);

          return {
            value: template,
            estimatedBytes,
            dispose() {
              geo.dispose();
              for (const m of uniqueMaps) m.dispose();
            },
          };
        } finally {
          // Original GLTF geometries, materials, and unretained textures are never kept on the template.
          const { geometries, materials, textures } = collectSceneResources(g.scene);
          for (const srcGeo of geometries) srcGeo.dispose();
          for (const tex of textures) {
            if (!retainedMaps?.has(tex)) tex.dispose();
          }
          for (const mat of materials) mat.dispose();
        }
      })
      .catch(() => ({ value: null, estimatedBytes: 0 })),
  );
}
