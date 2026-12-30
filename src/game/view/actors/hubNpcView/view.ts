/** Moves the persons and their beacons in 2 draw calls, once per frame, without allocations. */
import * as THREE from 'three/webgpu';
import { HUB_CREW_CAST, HUB_CREW_IDS, type HubCrewId, type HubTriadId } from '../../../../sim/npc/crewCast';
import { withContour } from '../../ink/edges';
import { PIECE } from '../pieceSurface';
import { attend } from './attention';
import { getSharedHubNpcCache } from './cache';
import { CREW_PIECES, crewBody } from './crewBodies';
import { createInstancedBeaconMaterial } from './materials';
import {
  BEACON_BASE_Y,
  BEACON_BOB_AMPLITUDE,
  BEACON_EMISSIVE_BASE,
  BEACON_EMISSIVE_PULSE,
  BEACON_PULSE_SPEED,
  HUB_NPC_PROFILES,
} from './profiles.data';
import { createNpcSlot } from './slot';
import { stride } from './stride';
import type { HubNpcPose, HubNpcRuntimeSlot, HubNpcView } from './types';

const POS_SMOOTH_RATE = 18;
const YAW_SMOOTH_RATE = 16;
const TELEPORT_SNAP_DISTANCE = 4.0;
/** The smoothed figure trails a walking person by about 0.08 m, and a standing one by nothing. */
const WALK_LAG = 0.0002;
/** Who stands this close to the hero, in metres, could cover what the camera looks at closely. */
const CLOSE_UP_ROOM = 3;
/** Metres from the player where a person takes the far version, and where the near one comes back. */
const FAR = { from: 13, until: 11.5 } as const;

// Module-level scratch math objects for zero per-frame allocations
const ONE_SCALE = new THREE.Vector3(1, 1, 1);
const tmpRootPos = new THREE.Vector3();
const tmpRootEuler = new THREE.Euler();
const tmpRootQuat = new THREE.Quaternion();
const tmpRootMat = new THREE.Matrix4();
const tmpBodyPos = new THREE.Vector3();
const tmpBodyEuler = new THREE.Euler();
const tmpBodyQuat = new THREE.Quaternion();
const tmpBodyMat = new THREE.Matrix4();
const tmpCombinedMat = new THREE.Matrix4();
const tmpBeaconPos = new THREE.Vector3();
const tmpBeaconEuler = new THREE.Euler();
const tmpBeaconQuat = new THREE.Quaternion();
const tmpBeaconScale = new THREE.Vector3();
const tmpBeaconMat = new THREE.Matrix4();

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Walk, breathe, brace against a noise or cower: keep the weight over the planted foot. */
function pose(slot: HubNpcRuntimeSlot, npc: HubNpcPose, lag: number, dt: number): void {
  const { bodyGroup } = slot;
  const cowers = npc.state === 'cower';
  const walks = !cowers && lag > WALK_LAG;
  slot.strideWeight += ((walks ? 1 : 0) - slot.strideWeight) * (1 - Math.exp(-dt * 17));
  // Travel drives the feet, so waiting or walking more slowly cannot cycle them in place.
  const length = slot.id === 'kroll' ? 0.46 : slot.id === 'crate_courier' ? 0.68 : 0.96;
  if (walks) slot.animPhase += Math.min(lag, dt * 3.8) * ((2 * Math.PI) / length);
  slot.idlePhase += dt * (1.3 + (slot.silhouetteInstanceId % 5) * 0.13);
  const rest = 1 - slot.strideWeight;
  const breath = 0.008 * Math.sin(slot.idlePhase + slot.silhouetteInstanceId * 2.4) * rest;
  const sway = Math.sin(slot.idlePhase * 0.61 + slot.silhouetteInstanceId);
  bodyGroup.rotation.y =
    cowers || npc.braced ? 0 : 0.11 * sway * rest - 0.058 * Math.sin(slot.animPhase) * slot.strideWeight;
  const settle = dt >= 0.5 ? 1 : 1 - Math.exp(-dt * 16);
  bodyGroup.position.y = -0.023 * Math.sin(slot.animPhase) ** 2 * slot.strideWeight;
  const lean = cowers ? 0.3 : npc.braced ? -0.1 : walks ? 0.045 * slot.strideWeight : 0;
  const height = HUB_NPC_PROFILES[slot.id].bodyScale[1] * (cowers ? 0.74 : npc.braced ? 0.93 : 1 + breath);
  bodyGroup.rotation.x += (lean - bodyGroup.rotation.x) * settle;
  bodyGroup.scale.y += (height - bodyGroup.scale.y) * settle;
}

/** Numbers of the pieces of one person in the batch, by `Number(far)`. */
type Shapes = readonly [near: readonly number[], far: readonly number[]];

/** One drawing for everybody: each person is `CREW_PIECES` copies that move on their own. */
function buildCrewBatch(
  material: THREE.Material,
  contours: boolean,
  slots: readonly HubNpcRuntimeSlot[],
): { readonly batch: THREE.BatchedMesh; readonly shapes: ReadonlyMap<HubCrewId, Shapes> } {
  const lined = (piece: THREE.BufferGeometry) => {
    const light = piece.getAttribute(PIECE.finish);
    return contours ? withContour(piece.clone(), { skip: (i) => light.getZ(i) > 0 }) : piece;
  };
  const cut = HUB_CREW_IDS.map((id) => {
    const { pieces, far } = crewBody(id);
    // Tiers without detail have only one version.
    return { id, near: pieces.map(lined), far: far === pieces ? [] : far.map(lined) };
  });
  let corners = 0;
  let indices = 0;
  for (const { near, far } of cut)
    for (const piece of [...near, ...far]) {
      corners += piece.getAttribute('position').count;
      indices += piece.index?.count ?? 0;
    }
  const batch = new THREE.BatchedMesh(slots.length * CREW_PIECES, corners, indices, material);
  batch.name = 'hub_npc_silhouettes_batch';
  batch.castShadow = true;
  batch.receiveShadow = false;
  batch.frustumCulled = false;
  batch.perObjectFrustumCulled = false;
  batch.sortObjects = false;
  batch.visible = false;

  const add = (piece: THREE.BufferGeometry) => batch.addGeometry(piece);
  const shapes = new Map(
    cut.map(({ id, near, far }): [HubCrewId, Shapes] => {
      const close = near.map(add);
      return [id, [close, far.length ? far.map(add) : close]];
    }),
  );
  if (contours) for (const { near, far } of cut) for (const piece of [...near, ...far]) piece.dispose();
  for (const slot of slots) {
    for (const [i, shape] of (shapes.get(slot.id)?.[0] ?? []).entries()) {
      const instance = batch.addInstance(shape);
      batch.setVisibleAt(instance, false);
      if (i === 0) slot.silhouetteInstanceId = instance;
    }
  }
  return { batch, shapes };
}

/**
 * Creates a pre-allocated Outpost-04 crew view: the 3 operators and up to 4 bystanders,
 * rendered in 2 draw calls (1 shadow-casting BatchedMesh of everybody with their lamps, and 1 instanced
 * triad beacon mesh). The files must be read (`loadHubCrew`).
 */
export function createHubNpcView(parent?: THREE.Object3D): HubNpcView {
  const cache = getSharedHubNpcCache();

  const group = new THREE.Group();
  group.name = 'hub_npcs';
  if (parent) {
    parent.add(group);
  }

  const triadCount = HUB_CREW_CAST.filter(({ look }) => HUB_NPC_PROFILES[look].category === 'triad').length;
  const beaconIntensityArray = new Float32Array(Math.max(1, triadCount)).fill(BEACON_EMISSIVE_BASE);
  const beaconIntensityAttr = new THREE.InstancedBufferAttribute(beaconIntensityArray, 1);
  const beaconMat = createInstancedBeaconMaterial(beaconIntensityAttr);

  const beaconMesh = new THREE.InstancedMesh(cache.geometries.beacon, beaconMat, Math.max(1, triadCount));
  beaconMesh.name = 'hub_npc_beacons_instanced';
  beaconMesh.castShadow = false;
  beaconMesh.receiveShadow = false;
  beaconMesh.frustumCulled = false;
  beaconMesh.count = 0;
  beaconMesh.visible = false;
  beaconMesh.userData.intensityAttr = beaconIntensityAttr;

  const slots: HubNpcRuntimeSlot[] = HUB_CREW_CAST.map(({ npcId, look }) =>
    createNpcSlot(npcId, look, cache, { batched: true, sharedBeaconMat: beaconMat }),
  );
  const slotById = new Map(slots.map((slot) => [slot.npcId, slot]));

  const { batch: silhouetteBatch, shapes } = buildCrewBatch(
    cache.materials.silhouette,
    cache.contours,
    slots,
  );

  group.add(silhouetteBatch, beaconMesh);
  for (const slot of slots) group.add(slot.root);

  let syncGen = 0;
  let visibleCountCached = 0;
  let activeBeaconCountCached = 0;
  let disposed = false;

  const setSlotBatchVisible = (slot: HubNpcRuntimeSlot, shown: boolean): void => {
    if (slot.batchVisible === shown) return;
    slot.batchVisible = shown;
    for (let i = 0; i < CREW_PIECES; i++) silhouetteBatch.setVisibleAt(slot.silhouetteInstanceId + i, shown);
  };

  const setSlotFar = (slot: HubNpcRuntimeSlot, far: boolean): void => {
    if (slot.far === far) return;
    slot.far = far;
    const pieces = shapes.get(slot.id)?.[far ? 1 : 0];
    for (let i = 0; i < CREW_PIECES; i++)
      silhouetteBatch.setGeometryIdAt(slot.silhouetteInstanceId + i, pieces?.[i] ?? 0);
  };

  return {
    group,
    slots,
    silhouetteBatch,
    beaconMesh,
    getSlot(npcId) {
      const slot = slotById.get(npcId);
      if (!slot) throw new Error(`No figure for ${npcId}`);
      return slot;
    },
    sync(npcs, debriefsSnap, dtS = 1 / 60, closeUpAt = null, playerAt = null, still = false) {
      if (disposed) return;

      const safeDt = typeof dtS === 'number' && Number.isFinite(dtS) && dtS > 0 ? dtS : 0;

      if (!npcs) {
        for (const slot of slots) {
          slot.root.visible = false;
          slot.initialized = false;
          setSlotBatchVisible(slot, false);
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
        silhouetteBatch.visible = false;
        beaconMesh.count = 0;
        beaconMesh.visible = false;
        visibleCountCached = 0;
        activeBeaconCountCached = 0;
        return;
      }

      syncGen += 1;
      let visible = 0;
      let activeBeacons = 0;
      let renderedBeacons = 0;

      const posAlpha = safeDt > 0 ? 1 - Math.exp(-POS_SMOOTH_RATE * safeDt) : 0;
      const yawAlpha = safeDt > 0 ? 1 - Math.exp(-YAW_SMOOTH_RATE * safeDt) : 0;

      for (const npc of npcs) {
        const slot = slotById.get(npc.id);
        if (!slot) continue;

        slot.lastSeenGen = syncGen;
        const shown = !closeUpAt || Math.hypot(npc.x - closeUpAt.x, npc.z - closeUpAt.z) > CLOSE_UP_ROOM;
        slot.root.visible = shown;
        setSlotBatchVisible(slot, shown);
        if (shown) visible += 1;
        const away = playerAt ? Math.hypot(npc.x - playerAt.x, npc.z - playerAt.z) : 0;
        setSlotFar(slot, away > (slot.far ? FAR.until : FAR.from));

        const targetYaw = normalizeYaw(npc.yaw);
        const dx = npc.x - slot.currentX;
        const dz = npc.z - slot.currentZ;
        const dist = Math.hypot(dx, dz);

        const yawBefore = slot.currentYaw;
        const snap = !slot.initialized || safeDt >= 0.5 || dist > TELEPORT_SNAP_DISTANCE;
        if (snap) {
          slot.currentX = npc.x;
          slot.currentZ = npc.z;
          slot.currentYaw = targetYaw;
          slot.initialized = true;
        } else {
          slot.currentX += dx * posAlpha;
          slot.currentZ += dz * posAlpha;
          slot.currentYaw = normalizeYaw(
            slot.currentYaw + shortestAngleDelta(slot.currentYaw, targetYaw) * yawAlpha,
          );
        }

        slot.root.position.set(slot.currentX, 0, slot.currentZ);
        slot.root.rotation.y = slot.currentYaw;

        const moved = snap ? 0 : dist * posAlpha;
        pose(slot, npc, moved, safeDt);
        const turned = snap ? 0 : shortestAngleDelta(yawBefore, slot.currentYaw);
        attend(slot, npc, playerAt, moved, turned, safeDt, still);

        if (shown) {
          tmpRootPos.set(slot.currentX, 0, slot.currentZ);
          tmpRootEuler.set(0, slot.currentYaw, 0);
          tmpRootQuat.setFromEuler(tmpRootEuler);
          tmpRootMat.compose(tmpRootPos, tmpRootQuat, ONE_SCALE);

          tmpBodyPos.set(0, slot.bodyGroup.position.y, 0);
          tmpBodyEuler.set(slot.bodyGroup.rotation.x, slot.bodyGroup.rotation.y, 0);
          tmpBodyQuat.setFromEuler(tmpBodyEuler);
          tmpBodyMat.compose(tmpBodyPos, tmpBodyQuat, slot.bodyGroup.scale);

          tmpCombinedMat.multiplyMatrices(tmpRootMat, tmpBodyMat);
          stride(silhouetteBatch, slot, tmpCombinedMat);
        }

        // Diegetic pulsing overhead `!` beacon diamond for triad operators (`pell`, `solis`, `kroll`).
        let beaconActive = false;
        if (slot.category === 'triad' && slot.beaconGroup) {
          const opBeacon = debriefsSnap?.operators?.[slot.id as HubTriadId];
          beaconActive = Boolean(opBeacon && (opBeacon.hasUnread || opBeacon.overheadMarker === '!'));
          slot.beaconGroup.visible = beaconActive;

          if (beaconActive) {
            slot.beaconPhase += safeDt * BEACON_PULSE_SPEED;
            const wave = 0.5 + 0.5 * Math.sin(slot.beaconPhase * 2);
            const beaconY = BEACON_BASE_Y + Math.sin(slot.beaconPhase) * BEACON_BOB_AMPLITUDE;
            const beaconRotY = slot.beaconPhase * 0.7;
            const scale = 0.94 + 0.16 * wave;
            const intensity = BEACON_EMISSIVE_BASE + BEACON_EMISSIVE_PULSE * wave;

            slot.beaconGroup.position.y = beaconY;
            slot.beaconGroup.rotation.y = beaconRotY;
            slot.beaconGroup.scale.set(scale, scale, scale);
            slot.beaconIntensity = intensity;
            slot.beaconGroup.userData.emissiveIntensity = intensity;
            activeBeacons += 1;

            if (shown && renderedBeacons < beaconIntensityArray.length) {
              tmpBeaconPos.set(slot.currentX, beaconY, slot.currentZ);
              tmpBeaconEuler.set(0, slot.currentYaw + beaconRotY, 0);
              tmpBeaconQuat.setFromEuler(tmpBeaconEuler);
              tmpBeaconScale.set(scale, scale, scale);
              tmpBeaconMat.compose(tmpBeaconPos, tmpBeaconQuat, tmpBeaconScale);
              beaconMesh.setMatrixAt(renderedBeacons, tmpBeaconMat);
              beaconIntensityArray[renderedBeacons] = intensity;
              renderedBeacons += 1;
            }
          }
        }

        slot.root.userData.npcId = npc.id;
        slot.root.userData.category = slot.category;
        slot.root.userData.state = npc.state;
        slot.root.userData.beaconActive = beaconActive;
      }

      // Hide any slot omitted from a partial snapshot.
      for (const slot of slots) {
        if (slot.lastSeenGen !== syncGen) {
          slot.root.visible = false;
          slot.initialized = false;
          setSlotBatchVisible(slot, false);
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
      }

      silhouetteBatch.visible = visible > 0;
      beaconMesh.count = renderedBeacons;
      beaconMesh.visible = renderedBeacons > 0;
      if (renderedBeacons > 0) {
        beaconMesh.instanceMatrix.clearUpdateRanges();
        beaconMesh.instanceMatrix.addUpdateRange(0, renderedBeacons * 16);
        beaconMesh.instanceMatrix.needsUpdate = true;
        beaconIntensityAttr.needsUpdate = true;
      }

      visibleCountCached = visible;
      activeBeaconCountCached = activeBeacons;
    },
    visibleCount() {
      return visibleCountCached;
    },
    activeBeaconCount() {
      return activeBeaconCountCached;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      visibleCountCached = 0;
      activeBeaconCountCached = 0;

      for (const slot of slots) {
        slot.root.visible = false;
        if (slot.beaconGroup) {
          slot.beaconGroup.visible = false;
        }
      }

      silhouetteBatch.visible = false;
      beaconMesh.count = 0;
      beaconMesh.visible = false;

      silhouetteBatch.dispose();
      beaconIntensityAttr.dispose();
      beaconMesh.dispose();
      beaconMat.dispose();

      group.clear();
      group.removeFromParent();
    },
  };
}
