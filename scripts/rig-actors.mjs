#!/usr/bin/env node
/**
 * Deterministic Skeletal Rigging & Animation Pipeline for Collex (`Collex-arb`).
 *
 * Rigs all enemy (`public/assets/enemies/*.glb`), boss (`public/assets/bosses/*.glb`),
 * and hub operator (`public/assets/characters/op_*.glb`) GLB models in-place using
 * `@gltf-transform/core` + `meshoptimizer`:
 *  - Preserves 100% of existing PBR materials, textures, UVs, and geometry.
 *  - Dequantizes & bakes mesh node transforms into root space so skinning obeys
 *    the glTF 2.0 specification (skinned mesh nodes have identity transforms).
 *  - Builds a proportion-matched articulated skeleton:
 *      - Humanoid / Biped (15 joints): Root, Hips, Spine, Chest, Head,
 *        Shoulder_L, Arm_L, ForeArm_L, Shoulder_R, Arm_R, ForeArm_R,
 *        UpLeg_L, Leg_L, UpLeg_R, Leg_R
 *  - Computes smooth normalized JOINTS_0 (UINT16) & WEIGHTS_0 (FLOAT32) vertex weights.
 *  - Generates 6 procedural AnimationClips: Idle, Walk, Run, Attack, Hit_A, Death_A.
 *  - Compresses with EXT_meshopt_compression and validates via `gltf-transform validate`.
 *
 * Usage:
 *   node scripts/rig-actors.mjs              # rig the 6 boss and 3 operator GLBs
 *   node scripts/rig-actors.mjs --dry-run    # inspect targets without writing
 *   node scripts/rig-actors.mjs <file.glb>   # rig specific GLB file(s)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');

export const REQUIRED_CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit_A', 'Death_A'];

// ---------------------------------------------------------------------------
// Math helpers (pure, deterministic, zero external deps)
// ---------------------------------------------------------------------------

/** Euler XYZ (radians) -> unit quaternion [x, y, z, w]. */
function quatFromEuler(rx, ry, rz) {
  const cx = Math.cos(rx * 0.5);
  const sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5);
  const sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5);
  const sz = Math.sin(rz * 0.5);
  const x = sx * cy * cz + cx * sy * sz;
  const y = cx * sy * cz - sx * cy * sz;
  const z = cx * cy * sz + sx * sy * cz;
  const w = cx * cy * cz - sx * sy * sz;
  const len = Math.hypot(x, y, z, w) || 1;
  return [x / len, y / len, z / len, w / len];
}

/** Smoothstep [0..1]. */
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/** Invert 3x3 upper-left of a 4x4 column-major matrix, then transpose (normal matrix). */
function normalMatrix3(m) {
  const a00 = m[0];
  const a01 = m[1];
  const a02 = m[2];
  const a10 = m[4];
  const a11 = m[5];
  const a12 = m[6];
  const a20 = m[8];
  const a21 = m[9];
  const a22 = m[10];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;

  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-12) {
    return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
  det = 1.0 / det;

  // Inverse of upper 3x3 (column-major), then transposed:
  const inv00 = b01 * det;
  const inv01 = (-a22 * a01 + a02 * a21) * det;
  const inv02 = (a12 * a01 - a02 * a11) * det;
  const inv10 = b11 * det;
  const inv11 = (a22 * a00 - a02 * a20) * det;
  const inv12 = (-a12 * a00 + a02 * a10) * det;
  const inv20 = b21 * det;
  const inv21 = (-a21 * a00 + a01 * a20) * det;
  const inv22 = (a11 * a00 - a01 * a10) * det;

  // Transpose of column-major 3x3:
  return [inv00, inv10, inv20, inv01, inv11, inv21, inv02, inv12, inv22];
}

// ---------------------------------------------------------------------------
// Skeleton builders
// ---------------------------------------------------------------------------

/**
 * Returns joint specs: `{ name, parent, pos: [x, y, z] }` in world bind coordinates.
 */
function buildHumanoidJointSpecs(bbox) {
  const { minX, maxX, minY, maxY, minZ, maxZ } = bbox;
  const H = Math.max(0.1, maxY - minY);
  const W = Math.max(0.1, maxX - minX);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const y0 = minY;

  return [
    { name: 'Root', parent: null, pos: [cx, y0, cz] },
    { name: 'Hips', parent: 'Root', pos: [cx, y0 + 0.5 * H, cz] },
    { name: 'Spine', parent: 'Hips', pos: [cx, y0 + 0.6 * H, cz] },
    { name: 'Chest', parent: 'Spine', pos: [cx, y0 + 0.72 * H, cz] },
    { name: 'Head', parent: 'Chest', pos: [cx, y0 + 0.85 * H, cz] },
    { name: 'Shoulder_L', parent: 'Chest', pos: [cx + 0.14 * W, y0 + 0.78 * H, cz] },
    { name: 'Arm_L', parent: 'Shoulder_L', pos: [cx + 0.27 * W, y0 + 0.74 * H, cz] },
    { name: 'ForeArm_L', parent: 'Arm_L', pos: [cx + 0.35 * W, y0 + 0.57 * H, cz] },
    { name: 'Shoulder_R', parent: 'Chest', pos: [cx - 0.14 * W, y0 + 0.78 * H, cz] },
    { name: 'Arm_R', parent: 'Shoulder_R', pos: [cx - 0.27 * W, y0 + 0.74 * H, cz] },
    { name: 'ForeArm_R', parent: 'Arm_R', pos: [cx - 0.35 * W, y0 + 0.57 * H, cz] },
    { name: 'UpLeg_L', parent: 'Hips', pos: [cx + 0.12 * W, y0 + 0.47 * H, cz] },
    { name: 'Leg_L', parent: 'UpLeg_L', pos: [cx + 0.12 * W, y0 + 0.24 * H, cz] },
    { name: 'UpLeg_R', parent: 'Hips', pos: [cx - 0.12 * W, y0 + 0.47 * H, cz] },
    { name: 'Leg_R', parent: 'UpLeg_R', pos: [cx - 0.12 * W, y0 + 0.24 * H, cz] },
  ];
}

// ---------------------------------------------------------------------------
// Smooth spatial vertex weight computation
// ---------------------------------------------------------------------------

/**
 * Picks top 4 (jointIdx, weight) pairs and normalizes weights to sum strictly to 1.0.
 */
function top4Normalized(pairs) {
  pairs.sort((a, b) => b[1] - a[1]);
  const j = [0, 0, 0, 0];
  const w = [0, 0, 0, 0];
  let sum = 0;
  for (let k = 0; k < Math.min(4, pairs.length); k++) {
    if (pairs[k][1] > 1e-5) {
      j[k] = pairs[k][0];
      w[k] = pairs[k][1];
      sum += w[k];
    }
  }
  if (sum <= 1e-6) {
    return { j: [1, 0, 0, 0], w: [1, 0, 0, 0] };
  }
  const inv = 1 / sum;
  w[0] *= inv;
  w[1] *= inv;
  w[2] *= inv;
  w[3] *= inv;
  // Re-adjust w[0] for exact float32 unit sum
  w[0] = Math.max(0, 1 - (w[1] + w[2] + w[3]));
  return { j, w };
}

/**
 * Computes smooth humanoid skin weights for a vertex (x, y, z) in world space.
 * Joint indices:
 *   0:Root, 1:Hips, 2:Spine, 3:Chest, 4:Head,
 *   5:Shoulder_L, 6:Arm_L, 7:ForeArm_L,
 *   8:Shoulder_R, 9:Arm_R, 10:ForeArm_R,
 *   11:UpLeg_L, 12:Leg_L, 13:UpLeg_R, 14:Leg_R
 */
function computeHumanoidWeights(x, y, bbox) {
  const H = Math.max(0.1, bbox.maxY - bbox.minY);
  const halfW = Math.max(0.05, (bbox.maxX - bbox.minX) * 0.5);
  const cx = (bbox.minX + bbox.maxX) * 0.5;

  const ny = (y - bbox.minY) / H; // 0 (feet) .. 1 (head top)
  const nx = (x - cx) / halfW; // -1 (right) .. +1 (left)
  const absX = Math.abs(nx);

  const pairs = [];

  // 1. Lower body (legs) blend: active below ny = 0.54
  const legMask = 1 - smoothstep(0.45, 0.55, ny);
  if (legMask > 0.001) {
    const leftSide = smoothstep(-0.08, 0.08, nx);
    const rightSide = 1 - leftSide;
    const kneeBlend = smoothstep(0.18, 0.3, ny); // 0 = lower leg, 1 = upper leg
    const upW = legMask * kneeBlend;
    const lowW = legMask * (1 - kneeBlend);
    if (leftSide > 0.001) {
      pairs.push([11, upW * leftSide], [12, lowW * leftSide]);
    }
    if (rightSide > 0.001) {
      pairs.push([13, upW * rightSide], [14, lowW * rightSide]);
    }
  }

  // 2. Arms blend: active in upper-body band ny in [0.42..0.86] and lateral |nx| > 0.32
  const armBandY = smoothstep(0.38, 0.48, ny) * (1 - smoothstep(0.82, 0.9, ny));
  const armMask = armBandY * smoothstep(0.3, 0.52, absX);
  if (armMask > 0.001) {
    const isLeft = nx >= 0;
    const shIdx = isLeft ? 5 : 8;
    const armIdx = isLeft ? 6 : 9;
    const foreIdx = isLeft ? 7 : 10;

    // Progress along arm from shoulder -> elbow -> forearm/hand
    const radialProg = smoothstep(0.34, 0.88, absX);
    const dropProg = 1 - smoothstep(0.5, 0.78, ny);
    const armProg = Math.max(radialProg, dropProg * 0.85);

    const wSh = Math.max(0, 1 - smoothstep(0.15, 0.45, armProg));
    const wFore = smoothstep(0.55, 0.82, armProg);
    const wArm = Math.max(0, 1 - wSh - wFore);
    pairs.push([shIdx, armMask * wSh], [armIdx, armMask * wArm], [foreIdx, armMask * wFore]);
  }

  // 3. Central torso & head blend: remainder weight
  const coreMask = Math.max(0, 1 - legMask) * Math.max(0, 1 - armMask);
  if (coreMask > 0.001) {
    const wHead = smoothstep(0.79, 0.87, ny);
    const wChest = smoothstep(0.64, 0.73, ny) * (1 - wHead);
    const wSpine = smoothstep(0.53, 0.62, ny) * (1 - smoothstep(0.68, 0.76, ny));
    const wHips = Math.max(0, 1 - wHead - wChest - wSpine);
    pairs.push([1, coreMask * wHips], [2, coreMask * wSpine], [3, coreMask * wChest], [4, coreMask * wHead]);
  }

  return top4Normalized(pairs);
}

// ---------------------------------------------------------------------------
// Animation clip builders
// ---------------------------------------------------------------------------

/**
 * Adds a rotation or translation channel to an animation clip.
 */
function addChannel(doc, anim, buffer, targetNode, pathName, times, values) {
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
  const type = pathName === 'rotation' ? 'VEC4' : 'VEC3';
  const output = doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
  const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
  const channel = doc
    .createAnimationChannel()
    .setTargetNode(targetNode)
    .setTargetPath(pathName)
    .setSampler(sampler);
  anim.addSampler(sampler).addChannel(channel);
}

/**
 * Samples a periodic or one-shot clip at N evenly spaced timestamps over [0..duration].
 */
function sampleClip(doc, buffer, clipName, duration, steps, jointsByName, poseFn) {
  const anim = doc.createAnimation(clipName);
  const times = [];
  for (let i = 0; i <= steps; i++) {
    times.push((i / steps) * duration);
  }

  /** @type {Map<string, { rot?: number[], trans?: number[] }>} */
  const tracks = new Map();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0..1
    const pose = poseFn(t);
    for (const [boneName, val] of Object.entries(pose)) {
      if (!jointsByName.has(boneName)) continue;
      let tr = tracks.get(boneName);
      if (!tr) {
        tr = {};
        tracks.set(boneName, tr);
      }
      if (val.rot) {
        if (!tr.rot) tr.rot = [];
        const q = quatFromEuler(val.rot[0], val.rot[1], val.rot[2]);
        tr.rot.push(q[0], q[1], q[2], q[3]);
      }
      if (val.trans) {
        if (!tr.trans) tr.trans = [];
        const base = jointsByName.get(boneName).getTranslation();
        tr.trans.push(base[0] + val.trans[0], base[1] + val.trans[1], base[2] + val.trans[2]);
      }
    }
  }

  for (const [boneName, tr] of tracks.entries()) {
    const node = jointsByName.get(boneName);
    if (tr.rot) addChannel(doc, anim, buffer, node, 'rotation', times, tr.rot);
    if (tr.trans) addChannel(doc, anim, buffer, node, 'translation', times, tr.trans);
  }
  return anim;
}

/** Thigh and shin with the foot, as shares of the height (buildHumanoidJointSpecs). */
const THIGH = 0.23;
const SHIN = 0.24;
const LEG = THIGH + SHIN;
/**
 * How a figure walks and runs. `step`: how far a foot lands ahead of the hip, in leg lengths; `duty`:
 * share of the cycle it stands; `hip`: height of the hips in leg lengths, plus `rise` in mid-step;
 * `lift` of the swinging foot. BOSS_MOTION in src/game/view/actors/bossMotion.ts holds step and duty too.
 */
const WALK = { step: 0.41, duty: 0.52, hip: 0.895, rise: 0.035, lift: 0.13, lean: 0.04, yaw: 0.05 };
const RUN = { step: 0.5, duty: 0.36, hip: 0.85, rise: 0.05, lift: 0.3, lean: 0.14, yaw: 0.07 };

/**
 * Hips and legs at `t` of a cycle. The foot is placed first and the leg follows, so a foot on the floor
 * moves back evenly and the figure does not skate. The left foot lands at 0, the right at 0.5.
 */
function stepPose(t, H, g) {
  // Highest in the middle of each step on the floor.
  const hip = g.hip + g.rise * Math.sin(Math.PI * ((2 * t) % 1)) ** 2;
  const leg = (phase) => {
    const p = phase % 1;
    const k = (p - g.duty) / (1 - g.duty);
    const down = p < g.duty;
    const ahead = down ? g.step * (1 - (2 * p) / g.duty) : g.step * (2 * smoothstep(0, 1, k) - 1);
    const lift = down ? 0 : g.lift * Math.sin(Math.PI * k) ** 0.7;
    const a = THIGH / LEG;
    const b = SHIN / LEG;
    const drop = hip - lift;
    const reach = Math.min(0.998, Math.hypot(ahead, drop));
    const thighIn = Math.acos((a * a + reach * reach - b * b) / (2 * a * reach));
    const knee = Math.PI - Math.acos((a * a + b * b - reach * reach) / (2 * a * b));
    // A positive turn about x moves a hanging leg back; knees point forward.
    return { thigh: Math.atan2(-ahead, drop) - thighIn - g.lean, knee };
  };
  const [left, right] = [leg(t), leg(t + 0.5)];
  const turn = Math.cos(t * Math.PI * 2);
  return {
    Hips: { trans: [0, (hip - 1) * LEG * H, 0], rot: [g.lean, -turn * g.yaw, 0] },
    UpLeg_L: { rot: [left.thigh, turn * g.yaw, 0] },
    Leg_L: { rot: [left.knee, 0, 0] },
    UpLeg_R: { rot: [right.thigh, turn * g.yaw, 0] },
    Leg_R: { rot: [right.knee, 0, 0] },
  };
}

function buildHumanoidAnimations(doc, buffer, jointsByName, H) {
  const TAU = Math.PI * 2;
  const bobScale = Math.max(0.02, H * 0.02);

  // 1. Idle (2.0s loop): subtle breathing chest rise, gentle arm sway, subtle head scan
  sampleClip(doc, buffer, 'Idle', 2.0, 16, jointsByName, (t) => {
    const s = Math.sin(t * TAU);
    const c = Math.cos(t * TAU);
    return {
      Hips: { trans: [0, s * bobScale * 0.35, 0], rot: [0, s * 0.02, 0] },
      Spine: { rot: [s * 0.025, 0, 0] },
      Chest: { rot: [s * 0.035, c * 0.02, 0] },
      Head: { rot: [-s * 0.02, Math.sin(t * TAU * 0.5) * 0.08, c * 0.02] },
      Arm_L: { rot: [s * 0.04, 0, 0.05 + s * 0.03] },
      Arm_R: { rot: [-s * 0.04, 0, -0.05 - s * 0.03] },
      ForeArm_L: { rot: [-0.12 - s * 0.03, 0, 0] },
      ForeArm_R: { rot: [-0.12 + s * 0.03, 0, 0] },
    };
  });

  // 2. Walk (1.0s loop): heavy stride, one foot always on the floor, counter-swinging arms
  sampleClip(doc, buffer, 'Walk', 1.0, 32, jointsByName, (t) => {
    const s = -Math.cos(t * TAU);
    return {
      ...stepPose(t, H, WALK),
      Spine: { rot: [0.04, -s * 0.05, 0] },
      Chest: { rot: [0.03, -s * 0.06, 0] },
      Head: { rot: [-0.05, s * 0.04, 0] },
      Arm_L: { rot: [-s * 0.32, 0, 0.06] },
      ForeArm_L: { rot: [-0.18 - Math.max(0, -s) * 0.18, 0, 0] },
      Arm_R: { rot: [s * 0.32, 0, -0.06] },
      ForeArm_R: { rot: [-0.18 - Math.max(0, s) * 0.18, 0, 0] },
    };
  });

  // 3. Run (0.65s loop): leaning forward, both feet off the floor between steps, strong arm pump
  sampleClip(doc, buffer, 'Run', 0.65, 32, jointsByName, (t) => {
    const s = -Math.cos(t * TAU);
    return {
      ...stepPose(t, H, RUN),
      Spine: { rot: [0.1, -s * 0.08, 0] },
      Chest: { rot: [0.08, -s * 0.1, 0] },
      Head: { rot: [-0.14, s * 0.06, 0] },
      Arm_L: { rot: [-s * 0.58, 0, 0.08] },
      ForeArm_L: { rot: [-0.55 - Math.max(0, -s) * 0.35, 0, 0] },
      Arm_R: { rot: [s * 0.58, 0, -0.08] },
      ForeArm_R: { rot: [-0.55 - Math.max(0, s) * 0.35, 0, 0] },
    };
  });

  // 4. Attack (0.8s one-shot): wind-up pullback (0..0.42) -> snappy strike (0.42..0.58) -> recover
  sampleClip(doc, buffer, 'Attack', 0.8, 16, jointsByName, (t) => {
    let wind = 0;
    let strike = 0;
    if (t < 0.42) {
      wind = smoothstep(0, 0.42, t);
    } else if (t < 0.58) {
      const k = smoothstep(0.42, 0.58, t);
      wind = 1 - k;
      strike = k;
    } else {
      strike = 1 - smoothstep(0.58, 1.0, t);
    }
    const twist = -wind * 0.45 + strike * 0.55;
    const pitch = -wind * 0.18 + strike * 0.28;
    return {
      Hips: {
        trans: [0, -wind * bobScale * 0.8, strike * bobScale * 1.4],
        rot: [pitch * 0.4, twist * 0.5, 0],
      },
      Spine: { rot: [pitch * 0.5, twist * 0.5, 0] },
      Chest: { rot: [pitch * 0.6, twist * 0.7, 0] },
      Head: { rot: [-pitch * 0.3, -twist * 0.3, 0] },
      Shoulder_R: { rot: [0, -wind * 0.25 + strike * 0.3, 0] },
      Arm_R: { rot: [-wind * 1.35 + strike * 1.15, 0, -0.25 - wind * 0.35] },
      ForeArm_R: { rot: [-0.35 - wind * 0.55 + strike * 0.25, 0, 0] },
      Arm_L: { rot: [wind * 0.35 - strike * 0.3, 0, 0.2] },
      ForeArm_L: { rot: [-0.4, 0, 0] },
      UpLeg_L: { rot: [-strike * 0.25, 0, 0] },
      UpLeg_R: { rot: [strike * 0.2, 0, 0] },
    };
  });

  // 5. Hit_A (0.45s one-shot): snappy backward torso/head recoil -> recover
  sampleClip(doc, buffer, 'Hit_A', 0.45, 12, jointsByName, (t) => {
    const k = t < 0.28 ? smoothstep(0, 0.28, t) : 1 - smoothstep(0.28, 1.0, t);
    return {
      Hips: { trans: [0, -k * bobScale * 0.6, -k * bobScale * 1.2], rot: [-k * 0.18, k * 0.14, 0] },
      Spine: { rot: [-k * 0.24, k * 0.1, 0] },
      Chest: { rot: [-k * 0.28, k * 0.12, -k * 0.08] },
      Head: { rot: [-k * 0.38, -k * 0.15, 0] },
      Arm_L: { rot: [-k * 0.45, 0, 0.2 + k * 0.35] },
      Arm_R: { rot: [-k * 0.35, 0, -0.2 - k * 0.35] },
    };
  });

  // 6. Death_A (0.9s one-shot): collapse/kneel -> fall backward cleanly to floor
  sampleClip(doc, buffer, 'Death_A', 0.9, 16, jointsByName, (t) => {
    const kneel = smoothstep(0.0, 0.45, t);
    const fall = smoothstep(0.35, 0.92, t);
    const dropY = -(kneel * 0.18 * H + fall * 0.26 * H);
    return {
      Hips: {
        trans: [0, dropY, -fall * 0.22 * H],
        rot: [-fall * 1.42, kneel * 0.12, fall * 0.14],
      },
      Spine: { rot: [kneel * 0.22 - fall * 0.15, 0, 0] },
      Chest: { rot: [kneel * 0.2 - fall * 0.12, 0, 0] },
      Head: { rot: [-fall * 0.25 + kneel * 0.15, fall * 0.2, 0] },
      UpLeg_L: { rot: [-kneel * 0.6 + fall * 0.45, 0, 0.12 * fall] },
      Leg_L: { rot: [kneel * 0.9 - fall * 0.55, 0, 0] },
      UpLeg_R: { rot: [-kneel * 0.55 + fall * 0.4, 0, -0.12 * fall] },
      Leg_R: { rot: [kneel * 0.85 - fall * 0.5, 0, 0] },
      Arm_L: { rot: [-fall * 0.45, 0, 0.25 + fall * 0.65] },
      Arm_R: { rot: [-fall * 0.35, 0, -0.25 - fall * 0.65] },
    };
  });
}

// ---------------------------------------------------------------------------
// Core GLB rigging function
// ---------------------------------------------------------------------------

async function rigGlbFile(io, filePath, { dryRun = false } = {}) {
  const doc = await io.read(filePath);
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  if (!scene) {
    throw new Error(`No scene in ${filePath}`);
  }

  // Strip any previously generated animations, skins, and RigRoot nodes (idempotent re-run)
  for (const anim of root.listAnimations()) anim.dispose();
  for (const skin of root.listSkins()) skin.dispose();
  for (const node of root.listNodes()) {
    if (node.getName() === 'Root' && !node.getMesh()) {
      node.dispose();
    }
  }

  const buffer = root.listBuffers()[0] ?? doc.createBuffer();

  // Gather all mesh nodes and bake their world transforms into FLOAT32 POSITION / NORMAL
  const meshNodes = root.listNodes().filter((n) => n.getMesh() !== null);
  if (meshNodes.length === 0) {
    throw new Error(`No mesh nodes found in ${filePath}`);
  }

  // Note: if multiple nodes share the same Mesh object, clone it so each node gets its own baked verts
  const seenMeshes = new Set();
  for (const node of meshNodes) {
    const mesh = node.getMesh();
    if (seenMeshes.has(mesh)) {
      node.setMesh(mesh.clone());
    }
    seenMeshes.add(node.getMesh());
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  // Bake transforms into vertex data and compute exact world bounding box
  for (const node of meshNodes) {
    const mesh = node.getMesh();
    const worldMat = node.getWorldMatrix();
    const nMat = normalMatrix3(worldMat);

    for (const prim of mesh.listPrimitives()) {
      const posAttr = prim.getAttribute('POSITION');
      if (!posAttr) continue;
      const count = posAttr.getCount();
      const newPos = new Float32Array(count * 3);
      const v = [0, 0, 0];

      for (let i = 0; i < count; i++) {
        posAttr.getElement(i, v);
        const x = worldMat[0] * v[0] + worldMat[4] * v[1] + worldMat[8] * v[2] + worldMat[12];
        const y = worldMat[1] * v[0] + worldMat[5] * v[1] + worldMat[9] * v[2] + worldMat[13];
        const z = worldMat[2] * v[0] + worldMat[6] * v[1] + worldMat[10] * v[2] + worldMat[14];
        newPos[i * 3] = x;
        newPos[i * 3 + 1] = y;
        newPos[i * 3 + 2] = z;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }

      const bakedPos = doc.createAccessor().setType('VEC3').setArray(newPos).setBuffer(buffer);
      prim.setAttribute('POSITION', bakedPos);

      const normAttr = prim.getAttribute('NORMAL');
      if (normAttr) {
        const nCount = normAttr.getCount();
        const newNorm = new Float32Array(nCount * 3);
        const n = [0, 0, 0];
        for (let i = 0; i < nCount; i++) {
          normAttr.getElement(i, n);
          const nx = nMat[0] * n[0] + nMat[3] * n[1] + nMat[6] * n[2];
          const ny = nMat[1] * n[0] + nMat[4] * n[1] + nMat[7] * n[2];
          const nz = nMat[2] * n[0] + nMat[5] * n[1] + nMat[8] * n[2];
          const len = Math.hypot(nx, ny, nz) || 1;
          newNorm[i * 3] = nx / len;
          newNorm[i * 3 + 1] = ny / len;
          newNorm[i * 3 + 2] = nz / len;
        }
        const bakedNorm = doc.createAccessor().setType('VEC3').setArray(newNorm).setBuffer(buffer);
        prim.setAttribute('NORMAL', bakedNorm);
      }

      const tanAttr = prim.getAttribute('TANGENT');
      if (tanAttr) {
        const tCount = tanAttr.getCount();
        const newTan = new Float32Array(tCount * 4);
        const t = [0, 0, 0, 1];
        for (let i = 0; i < tCount; i++) {
          tanAttr.getElement(i, t);
          const tx = worldMat[0] * t[0] + worldMat[4] * t[1] + worldMat[8] * t[2];
          const ty = worldMat[1] * t[0] + worldMat[5] * t[1] + worldMat[9] * t[2];
          const tz = worldMat[2] * t[0] + worldMat[6] * t[1] + worldMat[10] * t[2];
          const len = Math.hypot(tx, ty, tz) || 1;
          newTan[i * 4] = tx / len;
          newTan[i * 4 + 1] = ty / len;
          newTan[i * 4 + 2] = tz / len;
          newTan[i * 4 + 3] = t[3] >= 0 ? 1 : -1;
        }
        const bakedTan = doc.createAccessor().setType('VEC4').setArray(newTan).setBuffer(buffer);
        prim.setAttribute('TANGENT', bakedTan);
      }

      // Ensure TEXCOORD_* attributes use FLOAT32 (core glTF 2.0 without KHR_mesh_quantization)
      for (const sem of prim.listSemantics()) {
        if (sem.startsWith('TEXCOORD_')) {
          const uvAttr = prim.getAttribute(sem);
          if (uvAttr && uvAttr.getComponentType() !== 5126) {
            const uvCount = uvAttr.getCount();
            const newUv = new Float32Array(uvCount * 2);
            const uv = [0, 0];
            for (let i = 0; i < uvCount; i++) {
              uvAttr.getElement(i, uv);
              newUv[i * 2] = uv[0];
              newUv[i * 2 + 1] = uv[1];
            }
            const floatUv = doc.createAccessor().setType('VEC2').setArray(newUv).setBuffer(buffer);
            prim.setAttribute(sem, floatUv);
          }
        }
      }
    }
  }

  // Per glTF 2.0 spec, skinned mesh nodes should be root children of the scene with identity transform
  // (avoids NODE_SKINNED_MESH_NON_ROOT warnings and guarantees exact world-space bind pose).
  for (const node of meshNodes) {
    node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    if (node.getParentNode() !== null) {
      node.getParentNode().removeChild(node);
    }
    scene.addChild(node);
  }
  // Remove now-empty legacy wrapper nodes
  for (const child of scene.listChildren()) {
    if (child.getMesh() === null && child.listChildren().length === 0) {
      child.dispose();
    }
  }

  const bbox = { minX, maxX, minY, maxY, minZ, maxZ };
  const H = Math.max(0.1, maxY - minY);

  // Create skeleton joint hierarchy rooted directly on the scene
  const jointSpecs = buildHumanoidJointSpecs(bbox);
  const jointsByName = new Map();
  const jointNodes = [];
  const ibmData = new Float32Array(jointSpecs.length * 16);

  for (let i = 0; i < jointSpecs.length; i++) {
    const spec = jointSpecs[i];
    const jointNode = doc.createNode(spec.name);
    if (spec.parent === null) {
      jointNode.setTranslation(spec.pos);
      scene.addChild(jointNode);
    } else {
      const parentSpec = jointSpecs.find((s) => s.name === spec.parent);
      const parentNode = jointsByName.get(spec.parent);
      jointNode.setTranslation([
        spec.pos[0] - parentSpec.pos[0],
        spec.pos[1] - parentSpec.pos[1],
        spec.pos[2] - parentSpec.pos[2],
      ]);
      parentNode.addChild(jointNode);
    }
    jointNode.setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    jointsByName.set(spec.name, jointNode);
    jointNodes.push(jointNode);

    // Inverse bind matrix = translation(-bx, -by, -bz) in column-major order
    const off = i * 16;
    ibmData[off + 0] = 1;
    ibmData[off + 5] = 1;
    ibmData[off + 10] = 1;
    ibmData[off + 12] = -spec.pos[0];
    ibmData[off + 13] = -spec.pos[1];
    ibmData[off + 14] = -spec.pos[2];
    ibmData[off + 15] = 1;
  }

  const ibmAccessor = doc.createAccessor().setType('MAT4').setArray(ibmData).setBuffer(buffer);
  const skin = doc.createSkin(`${path.basename(filePath, '.glb')}_skin`);
  skin.setSkeleton(jointNodes[0]);
  skin.setInverseBindMatrices(ibmAccessor);
  for (const jn of jointNodes) {
    skin.addJoint(jn);
  }

  // Assign smooth JOINTS_0 (UINT16) & WEIGHTS_0 (FLOAT32) to every primitive & attach skin
  for (const node of meshNodes) {
    const mesh = node.getMesh();
    for (const prim of mesh.listPrimitives()) {
      const posAttr = prim.getAttribute('POSITION');
      if (!posAttr) continue;
      const count = posAttr.getCount();
      const jointsArr = new Uint16Array(count * 4);
      const weightsArr = new Float32Array(count * 4);
      const v = [0, 0, 0];

      for (let i = 0; i < count; i++) {
        posAttr.getElement(i, v);
        const { j, w } = computeHumanoidWeights(v[0], v[1], bbox);
        const o = i * 4;
        jointsArr[o] = j[0];
        jointsArr[o + 1] = j[1];
        jointsArr[o + 2] = j[2];
        jointsArr[o + 3] = j[3];
        weightsArr[o] = w[0];
        weightsArr[o + 1] = w[1];
        weightsArr[o + 2] = w[2];
        weightsArr[o + 3] = w[3];
      }

      const jAcc = doc.createAccessor().setType('VEC4').setArray(jointsArr).setBuffer(buffer);
      const wAcc = doc.createAccessor().setType('VEC4').setArray(weightsArr).setBuffer(buffer);
      prim.setAttribute('JOINTS_0', jAcc);
      prim.setAttribute('WEIGHTS_0', wAcc);
    }
    node.setSkin(skin);
  }

  // Build 6 procedural AnimationClips
  buildHumanoidAnimations(doc, buffer, jointsByName, H);

  // Prune orphaned accessors/nodes, apply EXT_meshopt_compression + KHR_mesh_quantization
  // (EXT_meshopt_compression FILTER mode encodes NORMAL as BYTE normalized, which requires KHR_mesh_quantization).
  await doc.transform(prune());
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
    method: EXTMeshoptCompression.EncoderMethod.FILTER,
  });

  if (!dryRun) {
    await io.write(filePath, doc);
  }

  const clips = root.listAnimations().map((a) => a.getName());
  const bytes = fs.statSync(filePath).size;
  return {
    file: path.relative(ROOT, filePath),
    joints: jointNodes.length,
    clips,
    bytes,
  };
}

function collectTargetGlbs() {
  const bossesDir = path.join(ROOT, 'public', 'assets', 'bosses');
  const charsDir = path.join(ROOT, 'public', 'assets', 'characters');

  const bosses = fs
    .readdirSync(bossesDir)
    .filter((f) => f.endsWith('.glb'))
    .sort()
    .map((f) => path.join(bossesDir, f));

  const operators = fs
    .readdirSync(charsDir)
    .filter((f) => f.startsWith('op_') && f.endsWith('.glb'))
    .sort()
    .map((f) => path.join(charsDir, f));

  return [...bosses, ...operators];
}

function validateGlb(filePath) {
  const out = execFileSync(CLI, ['validate', filePath], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const skipValidate = args.includes('--no-validate');
  const explicitFiles = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(ROOT, a));

  const targets = explicitFiles.length > 0 ? explicitFiles : collectTargetGlbs();

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

  console.log(`Rigging ${targets.length} actor GLB(s)${dryRun ? ' [DRY RUN]' : ''}...`);
  let failed = 0;
  for (const filePath of targets) {
    const info = await rigGlbFile(io, filePath, { dryRun });
    let valStatus = 'skipped';
    if (!dryRun && !skipValidate) {
      try {
        validateGlb(filePath);
        valStatus = 'valid (0 errors)';
      } catch (err) {
        failed++;
        valStatus = `INVALID: ${err.stdout || err.stderr || err.message}`;
      }
    }
    console.log(
      `  ${info.file.padEnd(52)} joints=${String(info.joints).padStart(2)} clips=${info.clips.length} ${(info.bytes / 1024).toFixed(0).padStart(4)}KB  ${valStatus}`,
    );
  }

  console.log(`\nDone: ${targets.length - failed}/${targets.length} passed.`);
  if (failed > 0) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
