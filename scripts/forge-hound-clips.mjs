#!/usr/bin/env node
/**
 * Writes `public/assets/characters/anim_hound.glb`: clips that make the shared skeleton run on
 * all fours, for the Ferrofluid Hound and the Void Fracture Hound. The spine lies level, the arms are
 * the forelegs. No new skeleton: the clips turn bones the skeleton already has.
 *
 * Feet are placed first and the legs follow (two bones, solved in the side plane), so a paw that
 * stands on the floor stays there. Clips are in place: the root never travels.
 *
 * Usage: node scripts/forge-hound-clips.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHARACTERS = path.join(ROOT, 'public', 'assets', 'characters');
/** The gallop has twice as many: its paws are down for five frames only. */
const FPS = 30;
const DEG = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const { sin, cos, max, min, PI } = Math;
const mix = THREE.MathUtils.lerp;
const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1);
/** Value at `t` along [time, value] keys, eased. */
const keys = (t, ...k) => {
  for (let i = 1; i < k.length; i++)
    if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(path.join(CHARACTERS, 'rig_medium.glb'));
const root = doc.getRoot();
const nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
const parentOf = new Map();
for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c.getName(), n.getName());
const bind = (name) => {
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  new THREE.Matrix4().fromArray(nodes.get(name).getWorldMatrix()).decompose(p, q, new THREE.Vector3());
  return { p, q };
};
const BONES = ['hips', 'spine', 'chest', 'head'];
for (const s of ['l', 'r'])
  for (const b of ['upperarm', 'lowerarm', 'wrist', 'hand', 'upperleg', 'lowerleg', 'foot', 'toes'])
    BONES.push(`${b}.${s}`);
const BIND = Object.fromEntries(BONES.map((b) => [b, bind(b)]));

/** Where the drawn paws end in the T-pose, on the left. They are one piece with shin and forearm. */
const PAW = { fore: [0.87, 1.11, 0], hind: [0.17, 0.007, 0.065] };

/**
 * One pose. `hip` height, `z` shift, `pitch` of the spine (90 is level), `arch` between hips and
 * chest, `look` of the head (0 is level), `yaw` of the head, `roll` of the body; `feet` holds the
 * paw of each leg as [forward, up] in metres from where it stands at rest.
 */
function solve({ hip = 0.47, z = 0, pitch = 84, arch = 0, look = 8, yaw = 0, roll = 0, feet = {} }) {
  const world = {};
  const at = { hips: new THREE.Vector3(0, hip, -0.34 + z) };
  const turn = (deg) => new THREE.Quaternion().setFromEuler(new THREE.Euler(deg * DEG, 0, roll * DEG, 'ZYX'));
  const body = { hips: turn(pitch - arch), spine: turn(pitch - arch / 2), chest: turn(pitch + arch) };
  const place = (child, parent) =>
    at[parent].clone().add(BIND[child].p.clone().sub(BIND[parent].p).applyQuaternion(body[parent]));
  at.spine = place('spine', 'hips');
  at.chest = place('chest', 'spine');
  for (const b of ['hips', 'spine', 'chest']) world[b] = body[b].clone().multiply(BIND[b].q);
  world.head = new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(look * DEG, yaw * DEG, roll * DEG, 'YXZ'))
    .multiply(BIND.head.q);
  /** Turns a bone from where it points in the T-pose to `dir`. */
  const aim = (bone, from, dir) =>
    new THREE.Quaternion().setFromUnitVectors(from, dir.clone().normalize()).multiply(BIND[bone].q);
  for (const s of ['l', 'r']) {
    for (const [leg, chain, owner, rest, bend] of [
      ['fore', ['upperarm', 'lowerarm', 'wrist', 'hand'], 'chest', 0.44, -1],
      ['hind', ['upperleg', 'lowerleg', 'foot', 'toes'], 'hips', -0.34, 1],
    ]) {
      const [a, b, c, d] = chain.map((n) => `${n}.${s}`);
      const [fz, fy] = feet[`${leg}.${s}`] ?? [0, 0];
      const start = place(a, owner);
      const goal = new THREE.Vector3(
        BIND[a].p.x * (leg === 'fore' ? 0.85 : 1),
        max(0, fy) + 0.025,
        rest + fz,
      );
      const la = BIND[a].p.distanceTo(BIND[b].p);
      const tip = new THREE.Vector3(...PAW[leg]);
      if (s === 'r') tip.x *= -1;
      tip.sub(BIND[b].p);
      const lb = tip.length();
      const to = goal.sub(start);
      const reach = THREE.MathUtils.clamp(to.length(), 0.06, (la + lb) * 0.995);
      to.normalize();
      const angle = Math.acos(
        THREE.MathUtils.clamp((la * la + reach * reach - lb * lb) / (2 * la * reach), -1, 1),
      );
      // Knees bend forward, elbows back.
      const upper = to.clone().applyAxisAngle(X, -bend * angle);
      const lower = to.clone().multiplyScalar(reach).sub(upper.clone().multiplyScalar(la)).normalize();
      const dirOf = (n, m) => BIND[m].p.clone().sub(BIND[n].p).normalize();
      world[a] = aim(a, dirOf(a, b), upper);
      world[b] = aim(b, tip.normalize(), lower);
      // Paw: hangs a little back while lifted.
      const paw = new THREE.Vector3(0, -1, leg === 'hind' ? 0.75 : 0.1 - max(0, fy) * 3);
      world[c] = leg === 'hind' ? aim(c, dirOf(c, d), paw) : aim(c, dirOf(c, d), paw);
      const flat = new THREE.Quaternion().setFromAxisAngle(X, max(0, fy) * 2.4);
      world[d] = leg === 'hind' ? flat.multiply(BIND[d].q) : world[c].clone();
    }
  }
  return { hips: at.hips, world };
}

const TAU = PI * 2;
/**
 * Foot path of a cycle: on the floor for `duty` of it, moving back, then lifted forward. `snap` lifts
 * and lands it steeply and lets it swing on backwards for a moment, as a fast paw does.
 */
const stride = (phase, length, height, duty, snap) => {
  const p = ((phase % 1) + 1) % 1;
  if (p < duty) return [length * (0.5 - p / duty), 0];
  const k = (p - duty) / (1 - duty);
  const carry = snap ? 0.35 * ((length * (1 - duty)) / duty) * (k * (1 - k) * (2 * k - 1)) : 0;
  return [length * (ease(k) - 0.5) + carry, height * sin(k * PI) ** (snap ? 0.5 : 1)];
};
const gait = (t, length, height, duty, phases, snap = false) =>
  Object.fromEntries(
    ['fore.l', 'fore.r', 'hind.l', 'hind.r'].map((f, i) => [
      f,
      stride(t + phases[i], length, height, duty, snap),
    ]),
  );

/** Share of the attack clip at which the game ends the wind-up and the blow (animate.ts, IMPACT_DEFAULT). */
const IMPACT = 0.4;
const GATHERED = IMPACT * 0.94;
const LANDS = IMPACT + (1 - IMPACT) * 0.55;

/** Clip name to [seconds, pose at t in 0..1]. */
const CLIPS = {
  Hound_Asleep: [
    3,
    (t) => ({
      hip: 0.24 + 0.008 * sin(t * TAU),
      pitch: 90,
      look: 38,
      yaw: 22,
      feet: {
        'fore.l': [0.12, -0.1],
        'fore.r': [0.14, -0.1],
        'hind.l': [0.12, -0.05],
        'hind.r': [0.12, -0.05],
      },
    }),
  ],
  Hound_Idle: [
    2.4,
    (t) => ({
      hip: 0.46 + 0.008 * sin(t * TAU),
      pitch: 82,
      look: 6 + 5 * sin(t * TAU),
      yaw: 16 * sin(t * TAU),
      arch: 3 * sin(t * TAU),
    }),
  ],
  Hound_Walk: [
    0.9,
    (t) => ({
      hip: 0.455 + 0.01 * sin(t * TAU * 2),
      pitch: 84,
      look: 14,
      roll: 2.5 * sin(t * TAU),
      feet: gait(t, 0.3, 0.09, 0.62, [0, 0.5, 0.75, 0.25]),
    }),
  ],
  // A gallop: each paw is down for a fifth of the time, so a dog's cadence carries it at 4.5 m/s.
  Hound_Run: [
    0.45,
    (t) => ({
      // The back carries the gallop: round while all four are under the body, hollow while they reach out. The front
      // goes down over the forelegs, the rear over the hind legs; the head stays level.
      hip: 0.44 + 0.05 * cos((t - 0.15) * TAU),
      z: 0.04 * cos((t - 0.8) * TAU),
      pitch: 84 + 8 * cos((t - 0.1) * TAU),
      arch: 4 + 24 * cos((t - 0.4) * TAU),
      look: 4 + 5 * cos((t - 0.2) * TAU),
      feet: gait(t, 0.52, 0.15, 0.19, [0, 0.12, 0.5, 0.6], true),
    }),
  ],
  /**
   * Gathers on its hind legs and waits, springs long with a hollow back, and takes the landing on its forelegs: chest
   * down, rear still coming. The game holds `GATHERED` until the blow, is at `LANDS` when the blow is over.
   */
  Hound_Pounce: [
    0.8,
    (t) => {
      const [g, up, l] = [GATHERED, GATHERED + (LANDS - GATHERED) * 0.45, LANDS];
      const crouch = keys(t, [0, 0], [g * 0.6, 0.9], [g, 1], [up, 0], [1, 0]);
      const air = keys(t, [0, 0], [g, 0], [up, 1], [l, 0], [1, 0]);
      const load = keys(t, [0, 0], [up, 0], [l, 0.55], [l + (1 - l) * 0.35, 1], [1, 0]);
      return {
        hip: 0.46 - 0.17 * crouch + 0.2 * air + 0.05 * load,
        z: -0.17 * crouch + 0.14 * air + 0.08 * load,
        pitch: 84 + 4 * crouch - 16 * air + 20 * load,
        look: 6 - 12 * crouch - 10 * air + 16 * load,
        arch: 22 * crouch - 20 * air + 10 * load,
        feet: {
          'fore.l': [0.1 * crouch + 0.4 * air + 0.2 * load, 0.3 * air],
          'fore.r': [0.04 * crouch + 0.34 * air + 0.12 * load, 0.24 * air],
          'hind.l': [0.06 * crouch - 0.3 * air + 0.02 * load, 0.16 * air + 0.05 * load],
          'hind.r': [-0.02 * crouch - 0.36 * air - 0.06 * load, 0.12 * air],
        },
      };
    },
  ],
  Hound_Hit: [
    0.36,
    (t) => {
      const k = keys(t, [0, 0], [0.25, 1], [1, 0]);
      return {
        hip: 0.46 - 0.07 * k,
        z: -0.09 * k,
        pitch: 84 - 10 * k,
        look: 6 - 30 * k,
        yaw: 24 * k,
        roll: 9 * k,
      };
    },
  ],
  /** Legs give way one after the other; ends on its side and stays there. */
  Hound_Death: [
    1.1,
    (t) => {
      const f = keys(t, [0, 0], [0.45, 0.6], [0.8, 1], [1, 1]);
      const r = keys(t, [0, 0], [0.3, 0.1], [0.8, 1], [1, 1]);
      return {
        hip: mix(0.46, 0.17, f),
        pitch: mix(84, 92, min(1, f * 1.2)),
        look: mix(6, 40, r),
        yaw: 30 * r,
        roll: 74 * r,
        feet: {
          'fore.l': [0.12 * r, 0.12 * r],
          'fore.r': [0.05 * r, -0.08 * r],
          'hind.l': [0.05 * r, 0.12 * r],
          'hind.r': [-0.05 * r, -0.06 * r],
        },
      };
    },
  ],
  Hound_Wake: [
    0.9,
    (t) => {
      const k = keys(t, [0, 0], [0.7, 1.06], [1, 1]);
      const lay = 1 - k;
      return {
        hip: mix(0.24, 0.46, k),
        pitch: mix(90, 82, k),
        look: mix(38, 6, k),
        yaw: 22 * lay,
        feet: {
          'fore.l': [0.12 * lay, -0.1 * lay],
          'fore.r': [0.14 * lay, -0.1 * lay],
          'hind.l': [0.12 * lay, -0.05 * lay],
          'hind.r': [0.12 * lay, -0.05 * lay],
        },
      };
    },
  ],
};

for (const a of root.listAnimations()) a.dispose();
const buffer = root.listBuffers()[0] ?? doc.createBuffer();
for (const [name, [seconds, poseAt]] of Object.entries(CLIPS)) {
  const frames = Math.round(seconds * FPS * (name === 'Hound_Run' ? 2 : 1));
  const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * seconds);
  const rot = Object.fromEntries(BONES.map((b) => [b, []]));
  const hips = [];
  const toRig = new THREE.Matrix4().fromArray(nodes.get(parentOf.get('hips')).getWorldMatrix()).invert();
  const rigTurn = bind(parentOf.get('hips')).q.invert();
  for (let i = 0; i <= frames; i++) {
    const p = solve(poseAt(i / frames));
    hips.push(...p.hips.clone().applyMatrix4(toRig).toArray());
    for (const b of BONES) {
      const up = p.world[parentOf.get(b)];
      const q = (up ? up.clone().invert() : rigTurn.clone()).multiply(p.world[b]).normalize();
      const prev = rot[b].slice(-4);
      if (prev.length && prev[0] * q.x + prev[1] * q.y + prev[2] * q.z + prev[3] * q.w < 0)
        q.set(-q.x, -q.y, -q.z, -q.w);
      rot[b].push(q.x, q.y, q.z, q.w);
    }
  }
  const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const anim = doc.createAnimation(name);
  const track = (bone, target, type, values) => {
    const output = doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    anim
      .addSampler(sampler)
      .addChannel(
        doc.createAnimationChannel().setTargetNode(nodes.get(bone)).setTargetPath(target).setSampler(sampler),
      );
  };
  track('hips', 'translation', 'VEC3', hips);
  for (const b of BONES) track(b, 'rotation', 'VEC4', rot[b]);
}
// Bones only: the carrier of the skin stays in rig_medium.glb.
for (const n of root.listNodes()) n.setMesh(null).setSkin(null);
for (const list of [root.listMeshes(), root.listSkins(), root.listMaterials(), root.listTextures()])
  for (const x of list) x.dispose();
await doc.transform(prune({ keepLeaves: true }));
for (const e of root.listExtensionsUsed()) e.dispose();
const file = path.join(CHARACTERS, 'anim_hound.glb');
await io.write(file, doc);
console.log(
  `anim_hound.glb  ${Object.keys(CLIPS).length} clips  ${((await io.writeBinary(doc)).byteLength / 1024).toFixed(0)} KB`,
);
