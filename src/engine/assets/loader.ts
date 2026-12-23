import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import { registerAssetLoaderStatsProvider } from '../libraryProfiler';
import type { TierName } from '../quality';
import { floatGeometry } from './floatGeometry';
import { ANIMS, CHARACTERS, type CharacterId, SURFACES, type SurfaceId } from './manifest';
import {
  type AssetMemoryStats,
  type AssetScope,
  createAssetResidencyTracker,
  type EvictionResult,
  estimateGeometryVramBytes,
  estimateTextureVramBytes,
} from './memoryBudget';

export type { AssetMemoryStats, AssetScope, EvictionResult } from './memoryBudget';

const url = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export interface SurfaceMaps {
  color: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture;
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
const textureLoader = new THREE.TextureLoader();

const surfaces = new Map<SurfaceId, Promise<SurfaceMaps>>();
const characters = new Map<CharacterId, Promise<CharacterTemplate>>();
const anims = new Map<string, Promise<THREE.AnimationClip[]>>();
const propCache = new Map<string, Promise<PropTemplate | null>>();

const CORE_PINNED_SURFACES = new Set<SurfaceId>(['concrete_wall', 'rust']);
const CORE_PINNED_CHARACTERS = new Set<string>(['auditor', 'hero', 'player']);
const CORE_PINNED_ANIMS = new Set<string>([CHARACTERS.auditor.anim]);
const residencyTracker = createAssetResidencyTracker('mid');
let activeAssetScope: AssetScope | undefined;

function resolveSurfaceScope(id: SurfaceId, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_SURFACES.has(id)) return 'core';
  return scope ?? activeAssetScope ?? 'core';
}

function resolveCharacterScope(id: CharacterId, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_CHARACTERS.has(id)) return 'core';
  return scope ?? activeAssetScope ?? 'core';
}

function resolveAnimScope(family: string, scope?: AssetScope): AssetScope {
  if (CORE_PINNED_ANIMS.has(family)) return 'core';
  return scope ?? activeAssetScope ?? 'core';
}

function estimateTextureBytes(tex: THREE.Texture | null | undefined): number {
  if (!tex) return 0;
  const img = tex.image as { width?: number; height?: number } | undefined;
  const w = typeof img?.width === 'number' ? img.width : 0;
  const h = typeof img?.height === 'number' ? img.height : 0;
  return estimateTextureVramBytes(w, h, tex.generateMipmaps !== false);
}

function estimateGeometryBytes(geo: THREE.BufferGeometry): number {
  const seenBuffers = new Set<ArrayBufferView>();
  let total = 0;

  if (geo.index?.array) {
    seenBuffers.add(geo.index.array);
    total += geo.index.array.byteLength;
  }

  for (const attr of Object.values(geo.attributes)) {
    if (!attr) continue;
    if ('data' in attr && attr.data?.array) {
      if (!seenBuffers.has(attr.data.array)) {
        seenBuffers.add(attr.data.array);
        total += attr.data.array.byteLength;
      }
    } else if ('array' in attr && attr.array) {
      if (!seenBuffers.has(attr.array)) {
        seenBuffers.add(attr.array);
        total += attr.array.byteLength;
      }
    }
  }

  return estimateGeometryVramBytes(total);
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
  const previous = activeAssetScope;
  setAssetMemoryTier(tier);
  setActiveAssetScope(scope);
  if (previous !== undefined && previous !== scope) {
    evictInactiveSectorAssets(scope);
    enforceAssetMemoryBudget(scope);
  }
}

/** Tags subsequent asset loads with the active Sector scope unless overridden or core-pinned. */
export function setActiveAssetScope(scope: AssetScope): void {
  activeAssetScope = scope;
}

/** Evicts and disposes all non-core assets outside the given active Sector scope. */
export function evictInactiveSectorAssets(activeScope: AssetScope): EvictionResult {
  return residencyTracker.evictInactiveScopes(activeScope);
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
  const tex = await textureLoader.loadAsync(url(path));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** PBR maps of one surface set. Cached; colour is sRGB, normal and ORM are data. */
export function loadSurface(id: SurfaceId, scope?: AssetScope): Promise<SurfaceMaps> {
  const entryKey = `surface:${id}`;
  const targetScope = resolveSurfaceScope(id, scope);
  let p = surfaces.get(id);
  if (p) {
    residencyTracker.touch(entryKey);
    residencyTracker.setScope(entryKey, targetScope);
    return p;
  }

  const s = SURFACES[id];
  p = Promise.all([texture(s.color, true), texture(s.normal, false), texture(s.orm, false)]).then(
    ([color, normal, orm]) => {
      const maps: SurfaceMaps = { color, normal, orm, tile: s.tile };
      const estimatedBytes =
        estimateTextureBytes(color) + estimateTextureBytes(normal) + estimateTextureBytes(orm);
      residencyTracker.register({
        key: entryKey,
        kind: 'surface',
        scope: targetScope,
        estimatedBytes,
        dispose: () => {
          if (surfaces.get(id) === p) surfaces.delete(id);
          color.dispose();
          normal.dispose();
          orm.dispose();
        },
      });
      return maps;
    },
  );
  surfaces.set(id, p);
  return p;
}

/** Surface sets the kit and wall details use in every level. */
export const COMMON_SURFACES: readonly SurfaceId[] = ['concrete_wall', 'rust', 'plywood', 'plastic_dark'];

/**
 * Starts the downloads every level needs (all character rigs and the common surfaces) so they run
 * while the rest of the game starts. Later loadCharacter/loadSurface calls share these promises.
 * A failure is left to that later call, which gets the same rejection.
 */
export function preloadCoreAssets(): void {
  for (const id of Object.keys(CHARACTERS) as CharacterId[]) loadCharacter(id, 'core').catch(() => {});
  for (const id of COMMON_SURFACES) loadSurface(id, 'core').catch(() => {});
}

/** Shared animation clips of one rig family. Cached and tracked by AssetResidencyTracker. */
export function loadAnim(family: string, scope?: AssetScope): Promise<THREE.AnimationClip[]> {
  const entryKey = `anim:${family}`;
  const targetScope = resolveAnimScope(family, scope);
  let p = anims.get(family);
  if (p) {
    residencyTracker.touch(entryKey);
    residencyTracker.setScope(entryKey, targetScope);
    return p;
  }

  const a = ANIMS[family];
  if (!a) return Promise.reject(new Error(`unknown animation family: ${family}`));

  p = gltfLoader.loadAsync(url(a.file)).then((g) => {
    const clips = g.animations;
    residencyTracker.register({
      key: entryKey,
      kind: 'anim',
      scope: targetScope,
      estimatedBytes: estimateAnimBytes(clips, a.bytes),
      dispose: () => {
        if (anims.get(family) === p) anims.delete(family);
      },
    });
    return clips;
  });
  anims.set(family, p);
  return p;
}

/** Mesh template plus the shared clips of its rig family. Cached; clone with cloneCharacter(). */
export function loadCharacter(id: CharacterId, scope?: AssetScope): Promise<CharacterTemplate> {
  const entryKey = `character:${id}`;
  const targetScope = resolveCharacterScope(id, scope);
  const c = CHARACTERS[id];
  let p = characters.get(id);
  if (p) {
    residencyTracker.touch(entryKey);
    residencyTracker.setScope(entryKey, targetScope);
    if (c) void loadAnim(c.anim, targetScope);
    return p;
  }

  p = Promise.all([gltfLoader.loadAsync(url(c.file)), loadAnim(c.anim, targetScope)]).then(([g, clips]) => {
    const template: CharacterTemplate = {
      scene: g.scene,
      clips,
      height: c.height,
    };
    residencyTracker.register({
      key: entryKey,
      kind: 'character',
      scope: targetScope,
      estimatedBytes: estimateSceneBytes(g.scene, c.bytes),
      dispose: () => {
        if (characters.get(id) === p) characters.delete(id);
        const { geometries, materials, textures } = collectSceneResources(g.scene);
        for (const geo of geometries) geo.dispose();
        for (const tex of textures) tex.dispose();
        for (const mat of materials) mat.dispose();
      },
    });
    return template;
  });
  characters.set(id, p);
  return p;
}

/** Independent skinned copy of a template (own skeleton, shared geometry). */
export function cloneCharacter(template: CharacterTemplate): THREE.Object3D {
  return SkeletonUtils.clone(template.scene);
}

/** Loads a static prop GLB from public/assets/props/, merges sub-meshes, normalises pivot to ground centre, and scales to targetHeight. */
export function loadPropModel(
  name: string,
  targetHeight: number,
  scope?: AssetScope,
): Promise<PropTemplate | null> {
  const key = `${name}:${targetHeight}`;
  const entryKey = `prop:${key}`;
  const targetScope: AssetScope = scope ?? activeAssetScope ?? 'core';
  let p = propCache.get(key);
  if (p) {
    residencyTracker.touch(entryKey);
    residencyTracker.setScope(entryKey, targetScope);
    return p;
  }

  p = gltfLoader
    .loadAsync(url(`assets/props/${name}.glb`))
    .then((g) => {
      g.scene.updateMatrixWorld(true);
      const meshes: THREE.Mesh[] = [];
      g.scene.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry) meshes.push(o);
      });
      if (meshes.length === 0) return null;

      let geo: THREE.BufferGeometry | null = null;
      if (meshes.length === 1) {
        const single = meshes[0] as THREE.Mesh;
        geo = floatGeometry(single.geometry.clone());
        geo.applyMatrix4(single.matrixWorld);
        if (!geo.getAttribute('normal')) geo.computeVertexNormals();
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
      if (!geo) return null;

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
      let estimatedBytes = estimateGeometryBytes(geo);
      for (const m of uniqueMaps) estimatedBytes += estimateTextureBytes(m);

      residencyTracker.register({
        key: entryKey,
        kind: 'prop',
        scope: targetScope,
        estimatedBytes,
        dispose: () => {
          if (propCache.get(key) === p) propCache.delete(key);
          geo.dispose();
          for (const m of uniqueMaps) m.dispose();
        },
      });
      return template;
    })
    .catch(() => null);
  propCache.set(key, p);
  return p;
}
