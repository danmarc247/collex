/**
 * Character rig preparation: turns a loaded character template (7 to 10 skinned and rigid
 * sub-meshes, one draw call each) into one SkinnedMesh on the same 41-joint skeleton, so a
 * character costs one draw call (two when it casts a shadow).
 *
 * The merged geometry gets three extra attributes the re-material reads:
 * - `part`  float: body part id (PART), from the sub-mesh name
 * - `rig`   vec3: bind-pose position normalized by figure height (y 0 at the feet, 1 at the top),
 *           stable under skinning, so stripes and seams follow the body
 * - `uv`    every sub-mesh gets one (eyes have none in the source: zeros)
 *
 * The source template from the asset loader is never modified.
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import type { CharacterTemplate } from '../../../engine/assets/loader';
import type { CharacterId } from '../../../engine/assets/manifest';
import { prunableCrowdBoneNames, rigClips, unusedCrowdControls, unusedCrowdLeaves } from './rigClips';

export const PART = {
  body: 0,
  head: 1,
  arm: 2,
  leg: 3,
  cape: 4,
  hat: 5,
  eyes: 6,
  jaw: 7,
} as const;

function partOf(name: string): number {
  const n = name.toLowerCase();
  if (n.includes('eye')) return PART.eyes;
  if (n.includes('jaw')) return PART.jaw;
  if (n.includes('hat') || n.includes('helmet') || n.includes('hood')) return PART.hat;
  if (n.includes('head') || n.includes('skull')) return PART.head;
  if (n.includes('arm')) return PART.arm;
  if (n.includes('leg')) return PART.leg;
  if (n.includes('cape') || n.includes('cloak')) return PART.cape;
  return PART.body;
}

/** A character prepared for cloning: one SkinnedMesh, its clips by name, the source texture. */
export interface MergedCharacter {
  /** Root holding the bone hierarchy and the merged mesh. Clone with cloneMerged(). */
  scene: THREE.Object3D;
  geometry: THREE.BufferGeometry;
  /** Colour texture of the source material (KayKit palette atlas). */
  map: THREE.Texture | null;
  clips: Map<string, THREE.AnimationClip>;
  /** Bind-pose height in model units (before any scale). */
  height: number;
  /** Draw calls the source template would have cost, for the report. */
  sourceMeshes: number;
  triangles: number;
  /** Bone names detached on cloned crowd rigs to reduce `updateMatrixWorld(true)` traversal cost. */
  readonly pruneBones?: ReadonlySet<string>;
  /** Filters and registers extra clips (e.g. quadruped hound clips) against this character's skeleton. */
  addClips?(extra: readonly THREE.AnimationClip[]): void;
  /** Disposes merged geometry, placeholder material, and template skeleton (never disposes cached `map`). */
  dispose?(): void;
}

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpNM = new THREE.Matrix3();

/** Builds the merged single-mesh character. Called once per character id. */
export function mergeCharacter(
  template: CharacterTemplate,
  id?: CharacterId,
  compactCrowd = false,
): MergedCharacter {
  const scene = SkeletonUtils.clone(template.scene);
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);

  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const skinned = meshes.find((m) => (m as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh | undefined;
  if (!skinned) throw new Error('character has no skinned mesh');
  const skeleton = skinned.skeleton;
  const bones = skeleton.bones;
  const boneIndex = new Map<THREE.Object3D, number>();
  for (let i = 0; i < bones.length; i++) boneIndex.set(bones[i] as THREE.Object3D, i);
  // New bone inverses relative to the pose the template is in (the bind pose for KayKit rigs):
  // vertices are baked into that pose below, so animation deforms them exactly as before.
  const inverses = bones.map((b) => b.matrixWorld.clone().invert());

  let map: THREE.Texture | null = null;
  let vCount = 0;
  let iCount = 0;
  for (const m of meshes) {
    const g = m.geometry;
    vCount += g.attributes.position?.count ?? 0;
    iCount += g.index ? g.index.count : (g.attributes.position?.count ?? 0);
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    if (!map && mat?.map) map = mat.map;
  }

  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const part = new Float32Array(vCount);
  const sIdx = new Uint16Array(vCount * 4);
  const sW = new Float32Array(vCount * 4);
  const index = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);

  let vo = 0;
  let io = 0;
  for (const m of meshes) {
    const g = m.geometry;
    const P = g.attributes.position as THREE.BufferAttribute;
    const N = g.attributes.normal as THREE.BufferAttribute | undefined;
    const T = g.attributes.uv as THREE.BufferAttribute | undefined;
    const sm = m as THREE.SkinnedMesh;
    const pid = partOf(m.name);
    let rigidBone = -1;
    // Per-bone skin matrices of this sub-mesh: boneWorld * IBM * bindMatrix (each skin may carry its
    // own inverse bind matrices, e.g. with quantized positions). A vertex's rest position is the
    // weighted sum of these applied to it; rigid sub-meshes use their world matrix.
    const skinMats: THREE.Matrix4[] = [];
    if (sm.isSkinnedMesh) {
      sm.skeleton.bones.forEach((bone, k) => {
        skinMats.push(
          bone.matrixWorld
            .clone()
            .multiply(sm.skeleton.boneInverses[k] as THREE.Matrix4)
            .multiply(sm.bindMatrix),
        );
      });
    } else {
      let p: THREE.Object3D | null = m.parent;
      while (p && !boneIndex.has(p)) p = p.parent;
      rigidBone = p ? (boneIndex.get(p) ?? 0) : 0;
      tmpM.copy(m.matrixWorld);
      tmpNM.getNormalMatrix(tmpM);
    }
    const SI = g.attributes.skinIndex as THREE.BufferAttribute | undefined;
    const SW = g.attributes.skinWeight as THREE.BufferAttribute | undefined;
    const srcBones = sm.isSkinnedMesh ? sm.skeleton.bones : null;
    for (let i = 0; i < P.count; i++) {
      if (sm.isSkinnedMesh && SI && SW) {
        const e = tmpM.elements;
        e.fill(0);
        for (let k = 0; k < 4; k++) {
          const w = SW.getComponent(i, k);
          if (w === 0) continue;
          const se = (skinMats[SI.getComponent(i, k)] as THREE.Matrix4).elements;
          for (let j = 0; j < 16; j++) e[j] = (e[j] as number) + (se[j] as number) * w;
        }
        tmpNM.getNormalMatrix(tmpM);
      }
      tmpV.fromBufferAttribute(P, i).applyMatrix4(tmpM);
      pos[(vo + i) * 3] = tmpV.x;
      pos[(vo + i) * 3 + 1] = tmpV.y;
      pos[(vo + i) * 3 + 2] = tmpV.z;
      if (N) {
        tmpN.fromBufferAttribute(N, i).applyMatrix3(tmpNM).normalize();
        nor[(vo + i) * 3] = tmpN.x;
        nor[(vo + i) * 3 + 1] = tmpN.y;
        nor[(vo + i) * 3 + 2] = tmpN.z;
      }
      if (T) {
        uv[(vo + i) * 2] = T.getX(i);
        uv[(vo + i) * 2 + 1] = T.getY(i);
      }
      part[vo + i] = pid;
      if (rigidBone >= 0 || !SI || !SW || !srcBones) {
        sIdx[(vo + i) * 4] = Math.max(0, rigidBone);
        sW[(vo + i) * 4] = 1;
      } else {
        for (let k = 0; k < 4; k++) {
          const src = srcBones[SI.getComponent(i, k)];
          sIdx[(vo + i) * 4 + k] = src ? (boneIndex.get(src) ?? 0) : 0;
          sW[(vo + i) * 4 + k] = SW.getComponent(i, k);
        }
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) index[io + i] = g.index.getX(i) + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < P.count; i++) index[io + i] = vo + i;
      io += P.count;
    }
    vo += P.count;
  }

  // Normalized bind-pose coordinates for the procedural masks.
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < vCount; i++) {
    const y = pos[i * 3 + 1] as number;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const height = Math.max(1e-3, maxY - minY);
  const rig = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    rig[i * 3] = (pos[i * 3] as number) / height;
    rig[i * 3 + 1] = ((pos[i * 3 + 1] as number) - minY) / height;
    rig[i * 3 + 2] = (pos[i * 3 + 2] as number) / height;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('part', new THREE.BufferAttribute(part, 1));
  geometry.setAttribute('rig', new THREE.BufferAttribute(rig, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(sIdx, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(sW, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  const placeholderMaterial = new THREE.MeshStandardNodeMaterial();
  const merged = new THREE.SkinnedMesh(geometry, placeholderMaterial);
  merged.name = 'body';
  // Bind with identity: positions are already in the skeleton's bind space.
  const mergedSkeleton = new THREE.Skeleton(bones, inverses);
  merged.bind(mergedSkeleton, new THREE.Matrix4());
  merged.frustumCulled = false;

  for (const m of meshes) {
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton?.dispose();
    m.removeFromParent();
  }
  scene.add(merged);
  scene.updateMatrixWorld(true);

  const crowd = id === 'standin' || id === 'enforcer' || id === 'runner' || id === 'heretic';
  let omit: Set<string> | undefined;
  let pruneBones: Set<string> | undefined;
  if (crowd) {
    omit = unusedCrowdControls(bones, sIdx, sW);
    if (compactCrowd) {
      for (const t of unusedCrowdLeaves(bones)) omit.add(t);
      pruneBones = prunableCrowdBoneNames(bones, sIdx, sW, true);
    }
  }
  const stripPos = crowd && compactCrowd;
  const clips = rigClips(template.clips, bones, omit, id === 'auditor', stripPos);

  return {
    scene,
    geometry,
    map,
    clips,
    height,
    sourceMeshes: meshes.length,
    triangles: iCount / 3,
    pruneBones,
    addClips(extra) {
      for (const [name, clip] of rigClips(extra, bones, omit, false, stripPos)) {
        clips.set(name, clip);
      }
    },
    dispose() {
      mergedSkeleton.dispose();
      placeholderMaterial.dispose();
      geometry.dispose();
    },
  };
}

/** Independent copy with its own skeleton; geometry and material are shared. */
export function cloneMerged(
  m: MergedCharacter,
  material: THREE.Material,
): {
  root: THREE.Object3D;
  mesh: THREE.SkinnedMesh;
  handR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
} {
  const root = SkeletonUtils.clone(m.scene);
  let mesh: THREE.SkinnedMesh | null = null;
  let handR: THREE.Object3D | null = null;
  let handL: THREE.Object3D | null = null;
  const toDetach: THREE.Object3D[] = [];
  const prune = m.pruneBones;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
    if (o.name === 'handslot.r' || o.name === 'handslotr') handR = o;
    if (o.name === 'handslot.l' || o.name === 'handslotl') handL = o;
    if (prune?.has(o.name)) toDetach.push(o);
  });
  for (let i = 0; i < toDetach.length; i++) {
    const node = toDetach[i];
    if (node) node.removeFromParent();
  }
  if (!mesh) throw new Error('clone lost its mesh');
  const sm = mesh as THREE.SkinnedMesh;
  sm.material = material;
  sm.frustumCulled = false;
  return { root, mesh: sm, handR, handL };
}
