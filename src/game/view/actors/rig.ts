/**
 * Character rig preparation: turns a loaded character template (7 to 10 skinned and rigid
 * sub-meshes, one draw call each) into one SkinnedMesh on the same 41-joint skeleton, so a
 * character costs one draw call (two when it casts a shadow). Built once per costume role.
 *
 * Code-built gear (gear.ts) and, for enemies, the weapon are baked into the same mesh with rigid
 * weights on their bone, so a fully dressed figure is still one draw call.
 *
 * Three geometries come out per role:
 * - `geometry`: full detail (source mesh plus gear and weapon)
 * - `lod`: the same skinned mesh decimated by vertex clustering (about a quarter of the
 *   triangles), swapped in for figures beyond the nearest few; same skeleton, same material
 * - `impostor`: the LOD mesh baked into its idle pose without skinning, for instanced crowds
 *
 * Attributes the re-material reads:
 * - `part`  float: body part id (PART), from the sub-mesh name; gear is PART.gear
 * - `rig`   vec3: bind-pose position normalized by figure height (y 0 at the feet, 1 at the top),
 *           stable under skinning, so stripes and seams follow the body
 * - `gcol`, `glow`, `flag`: gear colour, emission and surface flag (zero on the body)
 *
 * The source template from the asset loader is never modified.
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import type { CharacterTemplate } from '../../../engine/assets/loader';
import type { Fig, GearPiece } from './gear';
import { LOD_CELL, PLAYER_HEIGHT } from './tuning';

export const PART = {
  body: 0,
  head: 1,
  arm: 2,
  leg: 3,
  cape: 4,
  hat: 5,
  eyes: 6,
  jaw: 7,
  gear: 8,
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
  /** Decimated skinned geometry on the same skeleton. */
  lod: THREE.BufferGeometry;
  /** LOD geometry posed in the idle clip, no skinning: instanced crowd figures. */
  impostor: THREE.BufferGeometry;
  /** Colour texture of the source material (KayKit palette atlas). */
  map: THREE.Texture | null;
  clips: Map<string, THREE.AnimationClip>;
  /** Bind-pose height in model units (before any scale). */
  height: number;
  /** Draw calls the source template would have cost, for the report. */
  sourceMeshes: number;
  triangles: number;
  lodTriangles: number;
}

/** What to bake into the figure besides the source mesh. */
export interface BakeOptions {
  gear?: (f: Fig) => GearPiece[];
  /** Weapon geometry in metres in the right hand slot's frame (+Y along the weapon). */
  weapon?: THREE.BufferGeometry | null;
  /** Clip baked into the impostor pose. */
  pose?: string;
}

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpNM = new THREE.Matrix3();

/** Plain vertex arrays of a merged figure; index is a triangle list. */
interface Arrays {
  n: number;
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  part: Float32Array;
  rig: Float32Array;
  sIdx: Uint16Array;
  sW: Float32Array;
  gcol: Float32Array;
  glow: Float32Array;
  flag: Float32Array;
  index: Uint32Array;
}

function alloc(n: number, tris: number): Arrays {
  return {
    n,
    pos: new Float32Array(n * 3),
    nor: new Float32Array(n * 3),
    uv: new Float32Array(n * 2),
    part: new Float32Array(n),
    rig: new Float32Array(n * 3),
    sIdx: new Uint16Array(n * 4),
    sW: new Float32Array(n * 4),
    gcol: new Float32Array(n * 3),
    glow: new Float32Array(n),
    flag: new Float32Array(n),
    index: new Uint32Array(tris * 3),
  };
}

function toGeometry(a: Arrays, skinned: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2));
  g.setAttribute('part', new THREE.BufferAttribute(a.part, 1));
  g.setAttribute('rig', new THREE.BufferAttribute(a.rig, 3));
  g.setAttribute('gcol', new THREE.BufferAttribute(a.gcol, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(a.glow, 1));
  g.setAttribute('flag', new THREE.BufferAttribute(a.flag, 1));
  if (skinned) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(a.sIdx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(a.sW, 4));
  }
  const idx = a.n > 65535 ? a.index : Uint16Array.from(a.index);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * Vertex-clustering decimation: vertices in the same grid cell (per part, colour region and
 * surface flag) collapse to their mean; triangles that lose a corner are dropped. Skin weights
 * come from the cluster's first vertex. Gear uses a finer grid so thin lights survive.
 */
function decimate(a: Arrays, cell: number): Arrays {
  const key = new Map<string, number>();
  const map = new Int32Array(a.n);
  const rep: number[] = [];
  const sum: number[] = [];
  for (let i = 0; i < a.n; i++) {
    const gear = (a.part[i] as number) === PART.gear;
    const c = gear ? cell * 0.45 : cell;
    const k = [
      Math.floor((a.pos[i * 3] as number) / c),
      Math.floor((a.pos[i * 3 + 1] as number) / c),
      Math.floor((a.pos[i * 3 + 2] as number) / c),
      a.part[i],
      Math.round((a.uv[i * 2] as number) * 4),
      Math.round((a.uv[i * 2 + 1] as number) * 4),
      a.flag[i],
      gear
        ? Math.round((a.gcol[i * 3] as number) * 8) * 100 + Math.round((a.gcol[i * 3 + 2] as number) * 8)
        : 0,
    ].join(',');
    let id = key.get(k);
    if (id === undefined) {
      id = rep.length;
      key.set(k, id);
      rep.push(i);
      sum.push(0, 0, 0, 0, 0, 0, 0);
    }
    map[i] = id;
    const s = id * 7;
    sum[s] = (sum[s] as number) + (a.pos[i * 3] as number);
    sum[s + 1] = (sum[s + 1] as number) + (a.pos[i * 3 + 1] as number);
    sum[s + 2] = (sum[s + 2] as number) + (a.pos[i * 3 + 2] as number);
    sum[s + 3] = (sum[s + 3] as number) + (a.nor[i * 3] as number);
    sum[s + 4] = (sum[s + 4] as number) + (a.nor[i * 3 + 1] as number);
    sum[s + 5] = (sum[s + 5] as number) + (a.nor[i * 3 + 2] as number);
    sum[s + 6] = (sum[s + 6] as number) + 1;
  }
  const tris: number[] = [];
  const seen = new Set<string>();
  for (let t = 0; t < a.index.length; t += 3) {
    const i0 = map[a.index[t] as number] as number;
    const i1 = map[a.index[t + 1] as number] as number;
    const i2 = map[a.index[t + 2] as number] as number;
    if (i0 === i1 || i1 === i2 || i0 === i2) continue;
    const sorted = [i0, i1, i2].sort((x, y) => x - y).join(',');
    if (seen.has(sorted)) continue;
    seen.add(sorted);
    tris.push(i0, i1, i2);
  }
  const out = alloc(rep.length, tris.length / 3);
  out.index.set(tris);
  for (let id = 0; id < rep.length; id++) {
    const i = rep[id] as number;
    const s = id * 7;
    const cnt = sum[s + 6] as number;
    out.pos[id * 3] = (sum[s] as number) / cnt;
    out.pos[id * 3 + 1] = (sum[s + 1] as number) / cnt;
    out.pos[id * 3 + 2] = (sum[s + 2] as number) / cnt;
    tmpN.set(sum[s + 3] as number, sum[s + 4] as number, sum[s + 5] as number);
    if (tmpN.lengthSq() < 1e-8)
      tmpN.set(a.nor[i * 3] as number, a.nor[i * 3 + 1] as number, a.nor[i * 3 + 2] as number);
    tmpN.normalize();
    out.nor[id * 3] = tmpN.x;
    out.nor[id * 3 + 1] = tmpN.y;
    out.nor[id * 3 + 2] = tmpN.z;
    out.uv[id * 2] = a.uv[i * 2] as number;
    out.uv[id * 2 + 1] = a.uv[i * 2 + 1] as number;
    out.part[id] = a.part[i] as number;
    out.glow[id] = a.glow[i] as number;
    out.flag[id] = a.flag[i] as number;
    for (let k = 0; k < 3; k++) {
      out.rig[id * 3 + k] = a.rig[i * 3 + k] as number;
      out.gcol[id * 3 + k] = a.gcol[i * 3 + k] as number;
    }
    for (let k = 0; k < 4; k++) {
      out.sIdx[id * 4 + k] = a.sIdx[i * 4 + k] as number;
      out.sW[id * 4 + k] = a.sW[i * 4 + k] as number;
    }
  }
  return out;
}

/** Applies the skin pose of `bones` (world matrices times inverses) to a copy of `a`. */
function pose(a: Arrays, skin: THREE.Matrix4[]): Arrays {
  const out = alloc(a.n, a.index.length / 3);
  out.index.set(a.index);
  out.uv.set(a.uv);
  out.part.set(a.part);
  out.rig.set(a.rig);
  out.gcol.set(a.gcol);
  out.glow.set(a.glow);
  out.flag.set(a.flag);
  const e = tmpM.elements;
  for (let i = 0; i < a.n; i++) {
    e.fill(0);
    for (let k = 0; k < 4; k++) {
      const w = a.sW[i * 4 + k] as number;
      if (w === 0) continue;
      const se = (skin[a.sIdx[i * 4 + k] as number] as THREE.Matrix4).elements;
      for (let j = 0; j < 16; j++) e[j] = (e[j] as number) + (se[j] as number) * w;
    }
    tmpNM.getNormalMatrix(tmpM);
    tmpV
      .set(a.pos[i * 3] as number, a.pos[i * 3 + 1] as number, a.pos[i * 3 + 2] as number)
      .applyMatrix4(tmpM);
    out.pos.set([tmpV.x, tmpV.y, tmpV.z], i * 3);
    tmpN
      .set(a.nor[i * 3] as number, a.nor[i * 3 + 1] as number, a.nor[i * 3 + 2] as number)
      .applyMatrix3(tmpNM)
      .normalize();
    out.nor.set([tmpN.x, tmpN.y, tmpN.z], i * 3);
  }
  return out;
}

/** Builds the merged single-mesh character for one role. */
export function mergeCharacter(template: CharacterTemplate, opts: BakeOptions = {}): MergedCharacter {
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
  const byName = new Map<string, number>();
  for (let i = 0; i < bones.length; i++) {
    boneIndex.set(bones[i] as THREE.Object3D, i);
    byName.set((bones[i] as THREE.Bone).name, i);
  }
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

  // Gear and weapon, built first so the arrays can be sized once.
  const body = alloc(vCount, iCount / 3);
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
      body.pos[(vo + i) * 3] = tmpV.x;
      body.pos[(vo + i) * 3 + 1] = tmpV.y;
      body.pos[(vo + i) * 3 + 2] = tmpV.z;
      if (N) {
        tmpN.fromBufferAttribute(N, i).applyMatrix3(tmpNM).normalize();
        body.nor[(vo + i) * 3] = tmpN.x;
        body.nor[(vo + i) * 3 + 1] = tmpN.y;
        body.nor[(vo + i) * 3 + 2] = tmpN.z;
      }
      if (T) {
        body.uv[(vo + i) * 2] = T.getX(i);
        body.uv[(vo + i) * 2 + 1] = T.getY(i);
      }
      body.part[vo + i] = pid;
      if (rigidBone >= 0 || !SI || !SW || !srcBones) {
        body.sIdx[(vo + i) * 4] = Math.max(0, rigidBone);
        body.sW[(vo + i) * 4] = 1;
      } else {
        for (let k = 0; k < 4; k++) {
          const src = srcBones[SI.getComponent(i, k)];
          body.sIdx[(vo + i) * 4 + k] = src ? (boneIndex.get(src) ?? 0) : 0;
          body.sW[(vo + i) * 4 + k] = SW.getComponent(i, k);
        }
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) body.index[io + i] = g.index.getX(i) + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < P.count; i++) body.index[io + i] = vo + i;
      io += P.count;
    }
    vo += P.count;
  }

  // Figure frame: height, feet level, and metres-to-model scale S.
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < vCount; i++) {
    const y = body.pos[i * 3 + 1] as number;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const height = Math.max(1e-3, maxY - minY);
  const S = height / PLAYER_HEIGHT;

  // Extra pieces: gear on named bones, weapon on the right hand slot. Each in its own frame.
  const extras: { geo: THREE.BufferGeometry; bone: number; m: THREE.Matrix4 }[] = [];
  if (opts.gear) {
    const fig = figOf(body, bones, minY, S);
    for (const piece of opts.gear(fig)) {
      const bi = byName.get(piece.bone) ?? byName.get('chest') ?? 0;
      extras.push({
        geo: piece.b.build(),
        bone: bi,
        m: new THREE.Matrix4().makeScale(S, S, S).setPosition(0, minY, 0),
      });
    }
  }
  if (opts.weapon) {
    const slot = byName.get('handslotr');
    if (slot !== undefined) {
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      (bones[slot] as THREE.Bone).matrixWorld.decompose(p, q, s);
      extras.push({
        geo: opts.weapon,
        bone: slot,
        m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(S, S, S)),
      });
    }
  }
  let eV = 0;
  let eI = 0;
  for (const x of extras) {
    eV += x.geo.attributes.position?.count ?? 0;
    eI += x.geo.index ? x.geo.index.count : (x.geo.attributes.position?.count ?? 0);
  }
  const all = alloc(vCount + eV, (iCount + eI) / 3);
  all.pos.set(body.pos);
  all.nor.set(body.nor);
  all.uv.set(body.uv);
  all.part.set(body.part);
  all.sIdx.set(body.sIdx);
  all.sW.set(body.sW);
  all.index.set(body.index);
  vo = vCount;
  io = iCount;
  for (const x of extras) {
    const g = x.geo;
    const P = g.attributes.position as THREE.BufferAttribute;
    const N = g.attributes.normal as THREE.BufferAttribute;
    const Cc = g.attributes.color as THREE.BufferAttribute | undefined;
    const G = g.attributes.glow as THREE.BufferAttribute | undefined;
    const Fl = g.attributes.flag as THREE.BufferAttribute | undefined;
    tmpNM.getNormalMatrix(x.m);
    for (let i = 0; i < P.count; i++) {
      const v = vo + i;
      tmpV.fromBufferAttribute(P, i).applyMatrix4(x.m);
      all.pos.set([tmpV.x, tmpV.y, tmpV.z], v * 3);
      tmpN.fromBufferAttribute(N, i).applyMatrix3(tmpNM).normalize();
      all.nor.set([tmpN.x, tmpN.y, tmpN.z], v * 3);
      all.part[v] = PART.gear;
      all.sIdx[v * 4] = x.bone;
      all.sW[v * 4] = 1;
      if (Cc) all.gcol.set([Cc.getX(i), Cc.getY(i), Cc.getZ(i)], v * 3);
      all.glow[v] = G ? G.getX(i) : 0;
      all.flag[v] = Fl ? Fl.getX(i) : 0;
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) all.index[io + i] = g.index.getX(i) + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < P.count; i++) all.index[io + i] = vo + i;
      io += P.count;
    }
    vo += P.count;
    if (g !== opts.weapon) g.dispose();
  }

  // Normalized bind-pose coordinates for the procedural masks.
  for (let i = 0; i < all.n; i++) {
    all.rig[i * 3] = (all.pos[i * 3] as number) / height;
    all.rig[i * 3 + 1] = ((all.pos[i * 3 + 1] as number) - minY) / height;
    all.rig[i * 3 + 2] = (all.pos[i * 3 + 2] as number) / height;
  }

  const geometry = toGeometry(all, true);
  const lodArrays = decimate(all, height * LOD_CELL);
  const lod = toGeometry(lodArrays, true);

  const merged = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardNodeMaterial());
  merged.name = 'body';
  // Bind with identity: positions are already in the skeleton's bind space.
  merged.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  merged.frustumCulled = false;

  for (const m of meshes) m.removeFromParent();
  scene.add(merged);
  scene.updateMatrixWorld(true);

  const clips = new Map<string, THREE.AnimationClip>();
  for (const c of template.clips) clips.set(c.name, c);

  // Impostor: the LOD mesh frozen in the first frame of the pose clip.
  const impostor = toGeometry(
    pose(lodArrays, posedSkin(scene, clips.get(opts.pose ?? 'Idle') ?? null)),
    false,
  );

  return {
    scene,
    geometry,
    lod,
    impostor,
    map,
    clips,
    height,
    sourceMeshes: meshes.length,
    triangles: all.index.length / 3,
    lodTriangles: lodArrays.index.length / 3,
  };
}

/** Skin matrices (bone world * bone inverse) of a clone of `scene` posed at the clip's start. */
function posedSkin(scene: THREE.Object3D, clip: THREE.AnimationClip | null): THREE.Matrix4[] {
  const root = SkeletonUtils.clone(scene);
  let mesh: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
  });
  const sm = mesh as unknown as THREE.SkinnedMesh;
  if (clip) {
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).play();
    mixer.update(0);
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
  }
  root.updateMatrixWorld(true);
  return sm.skeleton.bones.map((b, i) =>
    b.matrixWorld.clone().multiply(sm.skeleton.boneInverses[i] as THREE.Matrix4),
  );
}

/** Bone anchors and body extents in figure metres (feet at y 0, PLAYER_HEIGHT tall). */
function figOf(a: Arrays, bones: THREE.Bone[], minY: number, S: number): Fig {
  const bone: Record<string, [number, number, number]> = {};
  const p = new THREE.Vector3();
  for (const b of bones) {
    p.setFromMatrixPosition(b.matrixWorld);
    bone[b.name] = [p.x / S, (p.y - minY) / S, p.z / S];
  }
  const ext = (parts: number[]) => {
    const e = { xr: 0, zf: -9, zb: 9, y0: 9, y1: -9 };
    for (let i = 0; i < a.n; i++) {
      if (!parts.includes(a.part[i] as number)) continue;
      const x = (a.pos[i * 3] as number) / S;
      const y = ((a.pos[i * 3 + 1] as number) - minY) / S;
      const z = (a.pos[i * 3 + 2] as number) / S;
      e.xr = Math.max(e.xr, Math.abs(x));
      e.zf = Math.max(e.zf, z);
      e.zb = Math.min(e.zb, z);
      e.y0 = Math.min(e.y0, y);
      e.y1 = Math.max(e.y1, y);
    }
    return e;
  };
  return { bone, torso: ext([PART.body]), head: ext([PART.head, PART.hat]) };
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
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
    if (o.name === 'handslot.r' || o.name === 'handslotr') handR = o;
    if (o.name === 'handslot.l' || o.name === 'handslotl') handL = o;
  });
  if (!mesh) throw new Error('clone lost its mesh');
  const sm = mesh as THREE.SkinnedMesh;
  sm.material = material;
  sm.frustumCulled = false;
  return { root, mesh: sm, handR, handL };
}
