/** Moves the persons and their beacons, once per frame, without creating objects. */
import * as THREE from 'three/webgpu';
import { HUB_CREW_CAST, type HubTriadId } from '../../../../sim/npc/crewCast';
import { getSharedHubNpcCache } from './cache';
import {
  BEACON_BASE_Y,
  BEACON_BOB_AMPLITUDE,
  BEACON_EMISSIVE_BASE,
  BEACON_EMISSIVE_PULSE,
  BEACON_PULSE_SPEED,
  HUB_NPC_PROFILES,
} from './profiles.data';
import { createNpcSlot } from './slot';
import type { HubNpcPose, HubNpcRuntimeSlot, HubNpcView } from './types';

const POS_SMOOTH_RATE = 18;
const YAW_SMOOTH_RATE = 16;
const TELEPORT_SNAP_DISTANCE = 4.0;
/** The smoothed figure trails a walking person by about 0.08 m, and a standing one by nothing. */
const WALK_LAG = 0.02;
/** Who stands this close to the hero, in metres, could cover what the camera looks at closely. */
const CLOSE_UP_ROOM = 3;

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Walk, breathe, brace against a noise or cower: a rigid figure leans and shrinks towards its feet. */
function pose(slot: HubNpcRuntimeSlot, npc: HubNpcPose, lag: number, dt: number): void {
  const { bodyGroup } = slot;
  const cowers = npc.state === 'cower';
  const walks = !cowers && lag > WALK_LAG;
  slot.animPhase += dt * (walks ? 8.5 : 2.2);
  bodyGroup.position.y = walks
    ? Math.abs(Math.sin(slot.animPhase)) * 0.035
    : Math.sin(slot.animPhase) * 0.012;
  bodyGroup.rotation.x = cowers ? 0.3 : npc.braced ? -0.1 : walks ? 0.06 : 0;
  bodyGroup.scale.y = HUB_NPC_PROFILES[slot.id].bodyScale[1] * (cowers ? 0.74 : npc.braced ? 0.93 : 1);
}

/**
 * Creates a pre-allocated Outpost-04 crew view: the 3 operators and up to 4 bystanders. It only
 * follows the `Npc` trait of the simulation; who is absent there is hidden here.
 */
export function createHubNpcView(parent?: THREE.Object3D): HubNpcView {
  const cache = getSharedHubNpcCache();

  const group = new THREE.Group();
  group.name = 'hub_npcs';
  if (parent) {
    parent.add(group);
  }

  const slots: HubNpcRuntimeSlot[] = HUB_CREW_CAST.map(({ npcId, look }) =>
    createNpcSlot(npcId, look, cache),
  );
  const slotById = new Map(slots.map((slot) => [slot.npcId, slot]));
  for (const slot of slots) group.add(slot.root);

  let syncGen = 0;
  let visibleCountCached = 0;
  let activeBeaconCountCached = 0;
  let disposed = false;

  return {
    group,
    slots,
    getSlot(npcId) {
      const slot = slotById.get(npcId);
      if (!slot) throw new Error(`No figure for ${npcId}`);
      return slot;
    },
    sync(npcs, debriefsSnap, dtS = 1 / 60, closeUpAt = null) {
      if (disposed) return;

      const safeDt = typeof dtS === 'number' && Number.isFinite(dtS) && dtS > 0 ? dtS : 0;

      if (!npcs) {
        for (const slot of slots) {
          slot.root.visible = false;
          slot.initialized = false;
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
        visibleCountCached = 0;
        activeBeaconCountCached = 0;
        return;
      }

      syncGen += 1;
      let visible = 0;
      let activeBeacons = 0;

      const posAlpha = safeDt > 0 ? 1 - Math.exp(-POS_SMOOTH_RATE * safeDt) : 0;
      const yawAlpha = safeDt > 0 ? 1 - Math.exp(-YAW_SMOOTH_RATE * safeDt) : 0;

      for (const npc of npcs) {
        const slot = slotById.get(npc.id);
        if (!slot) continue;

        slot.lastSeenGen = syncGen;
        const shown = !closeUpAt || Math.hypot(npc.x - closeUpAt.x, npc.z - closeUpAt.z) > CLOSE_UP_ROOM;
        slot.root.visible = shown;
        if (shown) visible += 1;

        const targetYaw = normalizeYaw(npc.yaw);
        const dx = npc.x - slot.currentX;
        const dz = npc.z - slot.currentZ;
        const dist = Math.hypot(dx, dz);

        if (!slot.initialized || safeDt >= 0.5 || dist > TELEPORT_SNAP_DISTANCE) {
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

        pose(slot, npc, dist, safeDt);

        // Diegetic pulsing overhead `!` beacon diamond for triad operators (`pell`, `solis`, `kroll`).
        let beaconActive = false;
        if (slot.category === 'triad' && slot.beaconGroup && slot.beaconMat) {
          const opBeacon = debriefsSnap?.operators?.[slot.id as HubTriadId];
          beaconActive = Boolean(opBeacon && (opBeacon.hasUnread || opBeacon.overheadMarker === '!'));
          slot.beaconGroup.visible = beaconActive;

          if (beaconActive) {
            slot.beaconPhase += safeDt * BEACON_PULSE_SPEED;
            const wave = 0.5 + 0.5 * Math.sin(slot.beaconPhase * 2);
            slot.beaconGroup.position.y = BEACON_BASE_Y + Math.sin(slot.beaconPhase) * BEACON_BOB_AMPLITUDE;
            slot.beaconGroup.rotation.y = slot.beaconPhase * 0.7;
            const scale = 0.94 + 0.16 * wave;
            slot.beaconGroup.scale.set(scale, scale, scale);
            slot.beaconMat.emissiveIntensity = BEACON_EMISSIVE_BASE + BEACON_EMISSIVE_PULSE * wave;
            activeBeacons += 1;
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
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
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
        slot.beaconMat?.dispose();
      }

      group.clear();
      group.removeFromParent();
    },
  };
}
