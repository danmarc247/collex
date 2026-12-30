/**
 * Live 3D Foundry Hazard & Landmark Rig (`src/game/view/level/foundryHazardView.ts`).
 *
 * Reads `sim.act2Hazards` (strictly read-only) to render:
 *  - Active Foundry pools (`molten_sodium`, `ferrofluid`, `amber_dew`) using pure-TSL shaders
 *  - Slag furnace vent telegraph & eruption rings (`telegraph` fill + `erupting` core flare)
 *  - Protective landmark pylons & containment shield rings (`heat_sink_pylon`, `amber_condenser`, `magnetic_baffle`)
 *
 * Batched into <= 9 `InstancedMesh`es with frustum culling and partial `addUpdateRange` uploads
 * (zero per-frame allocations) and clean disposal.
 */

import { float, instancedBufferAttribute, length, positionGeometry, step, vec2 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { createDisposalBag } from '../../../engine/disposalBag';
import {
  createAmberDewOverlayMaterial,
  createFerrofluidWaveMaterial,
  createSodiumMoltenMaterial,
  createTerminalHologramMaterial,
} from '../../../engine/materials';
import type { Act2FoundryHazardState } from '../../../sim/systems';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import { volume } from '../atmosphere';
import type { FrameInfo } from '../types';
import { mountDevices, waitingDevice } from './devices/deviceModels';
import type { TilesetId } from './tilesets';

const MAX_POOLS = 16;
const MAX_VENTS = 12;
const MAX_LANDMARKS = 8;

const TELEGRAPH_RING_COLOR = new THREE.Color(0xffb347);
const TELEGRAPH_FILL_COLOR = new THREE.Color(0xff5a1f);

export interface FoundryHazardViewPart {
  /** The shelter posts are read. */
  readonly ready: Promise<void>;
  readonly group: THREE.Group;
  update(
    sim: Sim,
    events: readonly SimEvent[],
    frame: FrameInfo,
    calm?: boolean,
    visible?: (x: number, z: number, radius: number) => boolean,
  ): void;
  dispose(): void;
}

function flushInstanced(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count === 0) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

function flushAttr(attr: THREE.InstancedBufferAttribute, count: number): void {
  if (count === 0) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count * attr.itemSize);
  attr.needsUpdate = true;
}

/** `place` colours the shelter posts. */
export function createFoundryHazardView(
  parent: THREE.Object3D,
  place: TilesetId = 'hub_foundry',
): FoundryHazardViewPart {
  const group = new THREE.Group();
  group.name = 'foundry_hazards_view';
  parent.add(group);

  // Shared geometries
  const poolGeo = volume('pool');
  poolGeo.rotateX(-Math.PI / 2);

  const ventDiscGeo = volume('ventDisc');
  ventDiscGeo.rotateX(-Math.PI / 2);

  const ventBlastGeo = volume('vent').scale(1, 2.2, 1);

  const posts = createDisposalBag();
  const waiting = waitingDevice(posts);
  const holoGeo = volume('pylon').scale(1, 0.78, 1);
  const shieldRingGeo = volume('pylonRim');
  shieldRingGeo.rotateX(-Math.PI / 2);

  // Shared TSL & WebGPU-safe materials
  const sodiumMat = createSodiumMoltenMaterial({ transparent: true, name: 'hazard_pool_sodium' });
  const ferroMat = createFerrofluidWaveMaterial({ transparent: true, name: 'hazard_pool_ferrofluid' });
  const amberMat = createAmberDewOverlayMaterial({ transparent: true, name: 'hazard_pool_amber' });

  // Telegraph rings + fills share one InstancedMesh via per-instance (r, g, b, alpha) and inner radius.
  const teleSpecAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VENTS * 2 * 4), 4);
  const teleInnerAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VENTS * 2), 1);
  const teleSpec = instancedBufferAttribute(teleSpecAttr, 'vec4') as unknown as Node<'vec4'>;
  const teleInner = instancedBufferAttribute(teleInnerAttr, 'float') as unknown as Node<'float'>;
  const discR = length(vec2(positionGeometry.x, positionGeometry.z));
  const ventTelegraphMat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  ventTelegraphMat.name = 'foundry_vent_telegraph_mat';
  ventTelegraphMat.colorNode = teleSpec.xyz;
  ventTelegraphMat.opacityNode = teleSpec.w.mul(step(teleInner, discR));

  // Erupting rings + fills share one InstancedMesh via per-instance inner radius (0.86 ring vs 0 fill).
  const eruptInnerAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VENTS * 2), 1);
  const eruptInner = instancedBufferAttribute(eruptInnerAttr, 'float') as unknown as Node<'float'>;
  const ventEruptDiscMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff2442,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  ventEruptDiscMat.name = 'foundry_vent_erupt_disc_mat';
  ventEruptDiscMat.opacityNode = float(0.85).mul(step(eruptInner, discR));

  const ventEruptMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff2442,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  ventEruptMat.name = 'foundry_vent_erupt_mat';

  const landmarkHolo = createTerminalHologramMaterial({
    accentHex: 0x18e0d0,
    secondaryHex: 0xffb347,
    baseOpacity: 0.82,
    name: 'foundry_landmark_holo_mat',
  });

  const shieldRingMat = new THREE.MeshBasicNodeMaterial({
    color: 0x18e0d0,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  shieldRingMat.name = 'foundry_landmark_shield_ring_mat';

  const makeBatch = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    capacity: number,
    order: number,
    receiveShadow = false,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = receiveShadow;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };

  // 9 InstancedMeshes total (down from 76 individual uninstanced meshes).
  const sodiumPools = makeBatch('foundry_pools_sodium', poolGeo, sodiumMat.material, MAX_POOLS, 2, true);
  const ferroPools = makeBatch('foundry_pools_ferrofluid', poolGeo, ferroMat.material, MAX_POOLS, 2, true);
  const amberPools = makeBatch('foundry_pools_amber', poolGeo, amberMat.material, MAX_POOLS, 2, true);
  const teleDiscs = makeBatch('foundry_vent_telegraphs', ventDiscGeo, ventTelegraphMat, MAX_VENTS * 2, 3);
  const eruptDiscs = makeBatch('foundry_vent_erupts', ventDiscGeo, ventEruptDiscMat, MAX_VENTS * 2, 3);
  const eruptBlasts = makeBatch('foundry_vent_blasts', ventBlastGeo, ventEruptMat, MAX_VENTS, 4);
  const pylons = makeBatch(
    'foundry_landmark_pylons',
    waiting.geometry,
    waiting.material,
    MAX_LANDMARKS,
    0,
    true,
  );
  const holos = makeBatch('foundry_landmark_holos', holoGeo, landmarkHolo.material, MAX_LANDMARKS, 4);
  const shields = makeBatch('foundry_landmark_shields', shieldRingGeo, shieldRingMat, MAX_LANDMARKS, 3);
  const batches = [
    sodiumPools,
    ferroPools,
    amberPools,
    teleDiscs,
    eruptDiscs,
    eruptBlasts,
    pylons,
    holos,
    shields,
  ];

  // Lightweight zero-draw scene anchors preserving `foundry_vent_0..11` inspection for tests/debug.
  const ventAnchors: THREE.Object3D[] = [];
  for (let i = 0; i < MAX_VENTS; i++) {
    const anchor = new THREE.Object3D();
    anchor.name = `foundry_vent_${i}`;
    anchor.visible = false;
    anchor.matrixAutoUpdate = false;
    group.add(anchor);
    ventAnchors.push(anchor);
  }

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const mtx = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const teleSpecArr = teleSpecAttr.array as Float32Array;
  const teleInnerArr = teleInnerAttr.array as Float32Array;
  const eruptInnerArr = eruptInnerAttr.array as Float32Array;

  let disposed = false;
  const ready = mountDevices(
    'foundry',
    place,
    () => disposed,
    (devices) => {
      pylons.geometry = posts.geometry(devices.model('post'));
      pylons.material = posts.material(devices.material);
    },
  );

  return {
    group,
    ready,
    update(sim: Sim, _events: readonly SimEvent[], frame: FrameInfo, calm = false, visible) {
      if (disposed) return;
      const hazards = (sim as Sim & { act2Hazards?: Act2FoundryHazardState }).act2Hazards;
      if (!hazards) {
        group.visible = false;
        return;
      }
      group.visible = true;

      const t = Number.isFinite(frame.time) ? frame.time : 0;
      const surgeLevel = hazards.surge?.surgeLevel ?? 0.25;
      const surgeScale = hazards.surge?.activeRadiusScale ?? 1.0;
      const resonance = hazards.resonanceIntensity ?? 0.2;

      const glowTime = calm ? 0 : t;
      sodiumMat.update(glowTime, hazards.overheated ? 1.35 : 1.0);
      ferroMat.update(glowTime, surgeLevel);
      amberMat.update(glowTime, resonance);
      landmarkHolo.update(glowTime, hazards.inLandmarkShield ? 1.25 : 0.9);

      // 1. Pools
      let nSodium = 0;
      let nFerro = 0;
      let nAmber = 0;
      quat.identity();
      const pools = hazards.pools;
      for (let i = 0; i < pools.length; i++) {
        const p = pools[i];
        if (!p) continue;
        const r = Math.max(0.25, p.baseRadius * (p.kind === 'ferrofluid' ? surgeScale : 1));
        if (visible && !visible(p.x, p.z, r + 0.5)) continue;
        mtx.compose(pos.set(p.x, 0.025, p.z), quat, scl.set(r, 1, r));
        if (p.kind === 'molten_sodium') {
          if (nSodium < MAX_POOLS) sodiumPools.setMatrixAt(nSodium++, mtx);
        } else if (p.kind === 'ferrofluid') {
          if (nFerro < MAX_POOLS) ferroPools.setMatrixAt(nFerro++, mtx);
        } else if (nAmber < MAX_POOLS) {
          amberPools.setMatrixAt(nAmber++, mtx);
        }
      }
      flushInstanced(sodiumPools, nSodium);
      flushInstanced(ferroPools, nFerro);
      flushInstanced(amberPools, nAmber);

      // 2. Slag Vents
      let nVent = 0;
      let nTele = 0;
      let nErupt = 0;
      let nBlast = 0;
      const vents = hazards.vents;
      for (let i = 0; i < vents.length && nVent < MAX_VENTS; i++) {
        const v = vents[i];
        if (!v) continue;
        if (v.phase !== 'telegraph' && v.phase !== 'erupting') continue;
        const radius = Math.max(0.4, v.spec.radius);
        if (visible && !visible(v.spec.x, v.spec.z, radius + 1.5)) continue;

        const anchor = ventAnchors[nVent];
        if (anchor) {
          anchor.position.set(v.spec.x, 0, v.spec.z);
          anchor.visible = true;
        }
        nVent++;

        if (v.phase === 'telegraph') {
          const fillRadius = Math.max(0.02, v.telegraphProgress) * radius;
          // Outer ring
          mtx.compose(pos.set(v.spec.x, 0.036, v.spec.z), quat, scl.set(radius, 1, radius));
          teleDiscs.setMatrixAt(nTele, mtx);
          teleSpecArr[nTele * 4] = TELEGRAPH_RING_COLOR.r;
          teleSpecArr[nTele * 4 + 1] = TELEGRAPH_RING_COLOR.g;
          teleSpecArr[nTele * 4 + 2] = TELEGRAPH_RING_COLOR.b;
          teleSpecArr[nTele * 4 + 3] = 0.9;
          teleInnerArr[nTele] = 0.86;
          nTele++;
          // Expanding fill disc
          mtx.compose(pos.set(v.spec.x, 0.038, v.spec.z), quat, scl.set(fillRadius, 1, fillRadius));
          teleDiscs.setMatrixAt(nTele, mtx);
          teleSpecArr[nTele * 4] = TELEGRAPH_FILL_COLOR.r;
          teleSpecArr[nTele * 4 + 1] = TELEGRAPH_FILL_COLOR.g;
          teleSpecArr[nTele * 4 + 2] = TELEGRAPH_FILL_COLOR.b;
          teleSpecArr[nTele * 4 + 3] = 0.34;
          teleInnerArr[nTele] = 0;
          nTele++;
        } else {
          const pulse = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 15);
          // Outer erupt ring
          mtx.compose(pos.set(v.spec.x, 0.036, v.spec.z), quat, scl.set(radius, 1, radius));
          eruptDiscs.setMatrixAt(nErupt, mtx);
          eruptInnerArr[nErupt] = 0.86;
          nErupt++;
          // Pulsing erupt fill
          const fr = radius * pulse;
          mtx.compose(pos.set(v.spec.x, 0.038, v.spec.z), quat, scl.set(fr, 1, fr));
          eruptDiscs.setMatrixAt(nErupt, mtx);
          eruptInnerArr[nErupt] = 0;
          nErupt++;
          // Vertical blast column
          const br = radius * 0.42 * pulse;
          mtx.compose(
            pos.set(v.spec.x, 1.1, v.spec.z),
            quat,
            scl.set(br, 1.0 + v.eruptingProgress * 0.4, br),
          );
          eruptBlasts.setMatrixAt(nBlast++, mtx);
        }
      }
      for (let i = nVent; i < ventAnchors.length; i++) {
        const anchor = ventAnchors[i];
        if (anchor) anchor.visible = false;
      }
      flushInstanced(teleDiscs, nTele);
      flushAttr(teleSpecAttr, nTele);
      flushAttr(teleInnerAttr, nTele);
      flushInstanced(eruptDiscs, nErupt);
      flushAttr(eruptInnerAttr, nErupt);
      flushInstanced(eruptBlasts, nBlast);

      // 3. Protective Landmarks
      let nLm = 0;
      const landmarks = hazards.landmarks;
      for (let i = 0; i < landmarks.length && nLm < MAX_LANDMARKS; i++) {
        const lm = landmarks[i];
        if (!lm) continue;
        const r = Math.max(0.5, lm.shieldRadius);
        if (visible && !visible(lm.x, lm.z, r + 1)) continue;
        quat.identity();
        mtx.compose(pos.set(lm.x, 0, lm.z), quat, scl.set(1, 1, 1));
        pylons.setMatrixAt(nLm, mtx);
        mtx.compose(pos.set(lm.x, 0.04, lm.z), quat, scl.set(r, 1, r));
        shields.setMatrixAt(nLm, mtx);
        quat.setFromAxisAngle(up, glowTime * 0.6 + i * 1.1);
        mtx.compose(pos.set(lm.x, 1.55, lm.z), quat, scl.set(1, 1, 1));
        holos.setMatrixAt(nLm, mtx);
        nLm++;
      }
      flushInstanced(pylons, nLm);
      flushInstanced(holos, nLm);
      flushInstanced(shields, nLm);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      teleSpecAttr.dispose();
      teleInnerAttr.dispose();
      eruptInnerAttr.dispose();
      for (const b of batches) b.dispose();
      poolGeo.dispose();
      ventDiscGeo.dispose();
      ventBlastGeo.dispose();
      posts.dispose();
      holoGeo.dispose();
      shieldRingGeo.dispose();
      sodiumMat.dispose();
      ferroMat.dispose();
      amberMat.dispose();
      ventTelegraphMat.dispose();
      ventEruptDiscMat.dispose();
      ventEruptMat.dispose();
      landmarkHolo.dispose();
      shieldRingMat.dispose();
    },
  };
}
