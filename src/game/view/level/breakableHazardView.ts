/**
 * Draws the hazards that the player can break: slag canisters and coolant standpipes, and the pool
 * that a broken pipe leaves. Reads the trap state only.
 *
 * A canister about to blow up marks the reach of its blast on the floor: a rim, and a disc that grows to it.
 * Neither blinks. Where a wall hides them, both still show faintly: walls are solid black and never fade.
 * A canister glows through the ring around its middle: amber, red and restless once it is damaged. The pool is
 * pale frost, not the cyan of the paint that makes the player faster; it shrinks before it dries up.
 */
import { mx_noise_float, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type CoolantPool, getWorldFloorHazardsState } from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo } from '../types';
import { BEHIND_MARKER, BEHIND_TINT, DRAW_ORDER, drawBehindWalls } from '../wallVisibility/behindMaterials';
import { buildBrokenPipe, buildCoolantPipe, buildSlagCanister, CANISTER_GLOW } from './breakableHazardParts';
import { createHazardMetal } from './hazardMetal';

const MAX_CANISTERS = 6;
const MAX_PIPES = 4;
/** Steps in which a pool spreads, and in which it dries up. */
const SPREAD = 14;
const DRY = 60;
const FROST = 0xd3e8f4;

/** Share of its full radius that a pool shows. */
export function poolSpread(p: Pick<CoolantPool, 'remainingSteps' | 'totalSteps'>): number {
  const age = p.totalSteps - p.remainingSteps;
  return Math.min(1, (age + 1) / SPREAD) * Math.min(1, 0.6 + (0.4 * p.remainingSteps) / DRY);
}

export interface BreakableHazardView {
  readonly group: THREE.Group;
  update(
    sim: Sim,
    frame: FrameInfo,
    reducedMotion: boolean,
    visible?: (x: number, z: number, radius: number) => boolean,
  ): void;
  dispose(): void;
}

/** @param paleWalls Sector IV: the red marker would be lost on its light walls, so it turns dark there. */
export function createBreakableHazardView(parent: THREE.Object3D, paleWalls = false): BreakableHazardView {
  const group = new THREE.Group();
  group.name = 'breakable_hazards';
  parent.add(group);

  const metal = createHazardMetal();
  const glow = new THREE.MeshBasicNodeMaterial({ color: 0xffffff });
  const flow = uniform(0);

  // Frost: solid towards the middle, ragged at the rim.
  const frost = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: FROST });
  const rim = uv().sub(0.5).length().mul(2);
  const grain = mx_noise_float(vec3(positionWorld.x.mul(2.4), positionWorld.z.mul(2.4), flow.mul(0.25)));
  frost.opacityNode = smoothstep(1, 0.55, rim.add(grain.mul(0.28))).mul(grain.mul(0.18).add(0.42));
  // Reach of a blast: a steady rim, and a thin disc that reaches it when the fuse ends.
  const warn = (opacity: number) =>
    new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0xff3c14, opacity });
  const rimMat = warn(0.85);
  const fillMat = warn(0.24);
  // The same marker where a wall stands in front of it.
  const behind = (opacity: number) => {
    const m = warn(opacity);
    if (paleWalls) m.color.setHex(BEHIND_TINT.white.enemy);
    drawBehindWalls(m);
    return m;
  };
  const rimBehindMat = behind(paleWalls ? BEHIND_MARKER.whiteRim : BEHIND_MARKER.dark);
  const fillBehindMat = behind(0.16);
  // Vapour: a low, wide mist that drifts over the pool.
  const mist = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: FROST,
  });
  const curl = mx_noise_float(vec3(uv().x.mul(14), uv().y.mul(1.6).sub(flow.mul(0.5)), flow.mul(0.4)));
  mist.opacityNode = smoothstep(0, 0.75, curl.add(0.15)).mul(uv().y.oneMinus()).mul(0.28);

  const batch = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, order = 0) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = name;
    m.count = 0;

    m.renderOrder = order;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
    return Object.assign(m, { previousCount: 0, dirty: false });
  };
  const { radius, height, y } = CANISTER_GLOW;
  const band = new THREE.CylinderGeometry(radius, radius, height, 20, 1, true).translate(0, y, 0);
  const canisters = batch('slag_canister', buildSlagCanister(), metal, MAX_CANISTERS);
  const bands = batch('slag_glow', band, glow, MAX_CANISTERS);
  const pipes = batch('coolant_pipe', buildCoolantPipe(), metal, MAX_PIPES);
  const stumps = batch('coolant_pipe_broken', buildBrokenPipe(), metal, MAX_PIPES);
  const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const pools = batch('coolant_pool', disc, frost, MAX_PIPES, 1);
  const ring = new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2);
  const rims = batch('slag_warning', ring, rimMat, MAX_CANISTERS, 2);
  const round = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const fills = batch('slag_warning_fill', round, fillMat, MAX_CANISTERS, 2);
  const rimsBehind = batch('slag_warning_behind', ring, rimBehindMat, MAX_CANISTERS, DRAW_ORDER.behind);
  const fillsBehind = batch(
    'slag_warning_fill_behind',
    round,
    fillBehindMat,
    MAX_CANISTERS,
    DRAW_ORDER.behind,
  );
  const wall = new THREE.CylinderGeometry(1, 0.8, 1, 24, 1, true).translate(0, 0.5, 0);
  const mists = batch('coolant_mist', wall, mist, MAX_PIPES, 4);
  const empty: never[] = [];
  const batches = [canisters, bands, pipes, stumps, pools, rims, fills, rimsBehind, fillsBehind, mists];
  for (const b of [canisters, pipes, stumps]) b.castShadow = b.receiveShadow = true;

  const calm = new THREE.Color(0xff9a2e);
  // Configure the colour attribute before the first visible canister.
  bands.setColorAt(0, calm);
  const hot = new THREE.Color(0xff3c14);
  const tint = new THREE.Color();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const put = (b: (typeof batches)[number], x: number, h: number, z: number, wide = 1, high = 1) => {
    if (b.count >= b.instanceMatrix.count) return;
    const index = b.count++;
    matrix.compose(at.set(x, h, z), turn, size.set(wide, high, wide));
    // Compare at GPU precision so an unchanged rotation does not trigger an upload.
    for (let i = 0; i < 16; i++) {
      if (
        index < b.previousCount &&
        b.instanceMatrix.array[index * 16 + i] === Math.fround(matrix.elements[i] as number)
      )
        continue;
      b.setMatrixAt(index, matrix);
      b.dirty = true;
      break;
    }
  };

  return {
    group,
    update(sim, frame, reducedMotion, visible) {
      flow.value = reducedMotion ? 0 : frame.time;
      for (const b of batches) b.count = 0;
      const state = getWorldFloorHazardsState(sim);
      for (const c of state?.slagCanisters ?? empty) {
        // Include room for the shadow. Blast warnings have their own pass below.
        if (c.detonated || (visible && !visible(c.x, c.z, 4))) continue;
        turn.setFromAxisAngle(up, c.x * 7 + c.z);
        put(canisters, c.x, 0, c.z);
        put(bands, c.x, 0, c.z);
        const harm = 1 - c.hp / c.maxHp;
        const beat = reducedMotion ? 1 : 1 + 0.25 * harm * Math.sin(frame.time * 15 + c.x);
        bands.setColorAt(bands.count - 1, tint.lerpColors(calm, hot, harm).multiplyScalar(1.6 * beat));
      }
      for (const c of state?.coolantConduits ?? empty) {
        if (visible && !visible(c.x, c.z, 4)) continue;
        turn.setFromAxisAngle(up, Math.round(c.x + c.z) * (Math.PI / 2));
        put(c.ruptured ? stumps : pipes, c.x, 0, c.z);
      }
      turn.identity();
      for (const c of state?.slagCanisters ?? empty) {
        if (c.detonated || c.fuseSteps < 0) continue;
        const grown = c.blastRadius * (1 - c.fuseSteps / Math.max(1, c.fuseTotal));
        put(rims, c.x, 0.03, c.z, c.blastRadius);
        put(rimsBehind, c.x, 0.03, c.z, c.blastRadius);
        put(fills, c.x, 0.028, c.z, grown);
        put(fillsBehind, c.x, 0.028, c.z, grown);
      }
      for (const p of state?.coolantPools ?? empty) {
        if (p.expired) continue;
        const r = p.radius * poolSpread(p);
        put(pools, p.x, 0.022, p.z, r);
        put(mists, p.x, 0.02, p.z, r * 0.9, 0.45);
      }
      if (bands.instanceColor) bands.instanceColor.needsUpdate = bands.count > 0;
      for (const b of batches) {
        b.visible = b.count > 0;
        if (b.dirty && b.count > 0) {
          b.instanceMatrix.clearUpdateRanges();
          b.instanceMatrix.addUpdateRange(0, b.count * 16);
          b.instanceMatrix.needsUpdate = true;
        }
        if (b.dirty || b.count !== b.previousCount) b.computeBoundingSphere();
        b.previousCount = b.count;
        b.dirty = false;
      }
    },
    dispose() {
      group.removeFromParent();
      for (const b of batches) {
        b.geometry.dispose();
        (b.material as THREE.Material).dispose();
        b.dispose();
      }
    },
  };
}
