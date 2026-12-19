import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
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

/** Loads a static prop GLB from public/assets/props/, merges sub-meshes, normalises pivot to ground centre, and scales to targetHeight. */
export function loadPropModel(name: string, targetHeight: number): Promise<PropTemplate | null> {
  const key = `${name}:${targetHeight}`;
  let p = propCache.get(key);
  if (!p) {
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
          geo = single.geometry.clone();
          geo.applyMatrix4(single.matrixWorld);
          if (!geo.getAttribute('normal')) geo.computeVertexNormals();
        } else {
          const parts: THREE.BufferGeometry[] = [];
          for (const mesh of meshes) {
            const part = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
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
        return {
          geometry: geo,
          map,
          normalMap,
          roughnessMap,
          metalnessMap,
          emissiveMap,
          roughness,
          metalness,
        };
      })
      .catch(() => null);
    propCache.set(key, p);
  }
  return p;
}
