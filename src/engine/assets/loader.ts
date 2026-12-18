import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ANIMS, CHARACTERS, type CharacterId, SURFACES, type SurfaceId } from './manifest';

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

const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const textureLoader = new THREE.TextureLoader();

const surfaces = new Map<SurfaceId, Promise<SurfaceMaps>>();
const characters = new Map<CharacterId, Promise<CharacterTemplate>>();
const anims = new Map<string, Promise<THREE.AnimationClip[]>>();

async function texture(path: string, srgb: boolean): Promise<THREE.Texture> {
  const tex = await textureLoader.loadAsync(url(path));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** PBR maps of one surface set. Cached; colour is sRGB, normal and ORM are data. */
export function loadSurface(id: SurfaceId): Promise<SurfaceMaps> {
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
