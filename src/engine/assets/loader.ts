import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import {
  ANIMS,
  CHARACTERS,
  type CharacterId,
  ENVIRONMENT,
  PROPS,
  type PropId,
  SURFACES,
  type SurfaceId,
} from './manifest';

const url = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export interface SurfaceMaps {
  color: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture;
  /** Displacement (white = high), only when asked for with `loadSurface(id, { height: true })` and the set has one. */
  height?: THREE.Texture;
  /** Metres covered by one repeat. */
  tile: number;
}

export interface PropTemplate {
  /** World-space geometry, float attributes, pivot at the bottom centre, ready for InstancedMesh. */
  geometry: THREE.BufferGeometry;
  /** Shared material: base colour, normal, and one ORM texture (occlusion R, roughness G, metalness B). */
  material: THREE.MeshStandardNodeMaterial;
  /** Bounding box in metres. */
  size: { x: number; y: number; z: number };
}

export interface CharacterTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  height: number;
}

const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const textureLoader = new THREE.TextureLoader();

const surfaces = new Map<SurfaceId, Promise<SurfaceMaps>>();
const characters = new Map<CharacterId, Promise<CharacterTemplate>>();
const anims = new Map<string, Promise<THREE.AnimationClip[]>>();
const heights = new Map<SurfaceId, Promise<THREE.Texture | null>>();
const props = new Map<PropId, Promise<PropTemplate>>();
let environment: Promise<THREE.Texture> | null = null;

async function texture(path: string, srgb: boolean): Promise<THREE.Texture> {
  const tex = await textureLoader.loadAsync(url(path));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Displacement map of a surface (data texture), or null when the source set has none. Cached. */
export function loadSurfaceHeight(id: SurfaceId): Promise<THREE.Texture | null> {
  let p = heights.get(id);
  if (!p) {
    const h = SURFACES[id].height;
    p = h ? texture(h, false) : Promise.resolve(null);
    heights.set(id, p);
  }
  return p;
}

/** PBR maps of one surface set. Cached; colour is sRGB, normal and ORM are data. `height` adds the displacement map. */
export async function loadSurface(id: SurfaceId, opts?: { height?: boolean }): Promise<SurfaceMaps> {
  const base = await loadSurfaceBase(id);
  if (!opts?.height) return base;
  const height = await loadSurfaceHeight(id);
  return height ? { ...base, height } : base;
}

function loadSurfaceBase(id: SurfaceId): Promise<SurfaceMaps> {
  let p = surfaces.get(id);
  if (!p) {
    const s = SURFACES[id];
    p = Promise.all([texture(s.color, true), texture(s.normal, false), texture(s.orm, false)]).then(
      ([color, normal, orm]) => ({ color, normal, orm, tile: s.tile }),
    );
    surfaces.set(id, p);
  }
  return p;
}

/** Float copy of a glTF geometry (meshopt output is quantized to integers), baked into world space. */
function bakeGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry;
  const geometry = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const a = src.getAttribute(name) as THREE.BufferAttribute;
    const itemSize = a.itemSize;
    const data = new Float32Array(a.count * itemSize);
    for (let i = 0; i < a.count; i++) {
      for (let c = 0; c < itemSize; c++) {
        data[i * itemSize + c] = c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i);
      }
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
  }
  const index = src.getIndex();
  if (index) geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(index.array), 1));
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * One prop model: a single world-space geometry and a single material, shared by every instance.
 * Cached. Anisotropy of the textures is left to the caller. Throws for an id that is not in the manifest.
 */
export function loadProp(id: PropId): Promise<PropTemplate> {
  let p = props.get(id);
  if (!p) {
    const asset = PROPS[id];
    p = gltfLoader.loadAsync(url(asset.file)).then((g) => {
      g.scene.updateMatrixWorld(true);
      let mesh: THREE.Mesh | null = null;
      g.scene.traverse((o) => {
        if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh;
      });
      if (!mesh) throw new Error(`prop ${id}: no mesh in ${asset.file}`);
      const m = mesh as THREE.Mesh;
      const src = m.material as THREE.MeshStandardMaterial;
      const material = new THREE.MeshStandardNodeMaterial({
        map: src.map,
        normalMap: src.normalMap,
        aoMap: src.aoMap,
        roughnessMap: src.roughnessMap,
        metalnessMap: src.metalnessMap,
        roughness: src.roughness,
        metalness: src.metalness,
        side: src.side,
      });
      material.name = src.name;
      return { geometry: bakeGeometry(m), material, size: { ...asset.size } };
    });
    props.set(id, p);
  }
  return p;
}

/** Night street HDRI as an equirectangular half-float texture, linear, ready for PMREM. Cached. */
export function loadEnvironment(): Promise<THREE.Texture> {
  if (!environment) {
    if (!ENVIRONMENT) return Promise.reject(new Error('no environment map in the asset manifest'));
    environment = new HDRLoader().loadAsync(url(ENVIRONMENT.file)).then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.name = 'night_env';
      return tex;
    });
  }
  return environment;
}

function loadAnim(family: string): Promise<THREE.AnimationClip[]> {
  let p = anims.get(family);
  if (!p) {
    const a = ANIMS[family];
    if (!a) return Promise.reject(new Error(`unknown animation family: ${family}`));
    p = gltfLoader.loadAsync(url(a.file)).then((g) => g.animations);
    anims.set(family, p);
  }
  return p;
}

/** Mesh template plus the shared clips of its rig family. Cached; clone with cloneCharacter(). */
export function loadCharacter(id: CharacterId): Promise<CharacterTemplate> {
  let p = characters.get(id);
  if (!p) {
    const c = CHARACTERS[id];
    p = Promise.all([gltfLoader.loadAsync(url(c.file)), loadAnim(c.anim)]).then(([g, clips]) => ({
      scene: g.scene,
      clips,
      height: c.height,
    }));
    characters.set(id, p);
  }
  return p;
}

/** Independent skinned copy of a template (own skeleton, shared geometry). */
export function cloneCharacter(template: CharacterTemplate): THREE.Object3D {
  return SkeletonUtils.clone(template.scene);
}
