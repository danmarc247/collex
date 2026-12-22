/** Moves the persons and their beacons, once per frame, without creating objects. */
import * as THREE from 'three/webgpu';
import { HUB_ROUTINE_NPC_IDS, type HubRoutineNpcId, type HubTriadId } from '../../../../sim/npc/hubRoutines';
import { getSharedHubNpcCache } from './cache';
import {
  BEACON_BASE_Y,
  BEACON_BOB_AMPLITUDE,
  BEACON_EMISSIVE_BASE,
  BEACON_EMISSIVE_PULSE,
  BEACON_PULSE_SPEED,
} from './profiles.data';
import { createNpcSlot } from './slot';
import type { HubNpcRuntimeSlot, HubNpcView } from './types';

const POS_SMOOTH_RATE = 18;
const YAW_SMOOTH_RATE = 16;
const TELEPORT_SNAP_DISTANCE = 4.0;

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Creates a pre-allocated Outpost-04 Living NPC & Debrief Beacon 3D View covering all 3
 * Named Hub Triad operators (`pell`, `solis`, `kroll`) and 3 Ambient Outpost Crew
 * (`sump_sweeper`, `offshift_runner`, `crate_courier`).
 */
export function createHubNpcView(parent?: THREE.Object3D): HubNpcView {
  const cache = getSharedHubNpcCache();

  const group = new THREE.Group();
  group.name = 'hub_npcs';
  if (parent) {
    parent.add(group);
  }

  const slots: HubNpcRuntimeSlot[] = HUB_ROUTINE_NPC_IDS.map((id) => createNpcSlot(id, cache));
  const slotById = {} as Record<HubRoutineNpcId, HubNpcRuntimeSlot>;
  for (const slot of slots) {
    slotById[slot.id] = slot;
    group.add(slot.root);
  }

  let syncGen = 0;
  let visibleCountCached = 0;
  let activeBeaconCountCached = 0;
  let disposed = false;

  return {
    group,
    slots,
    getSlot(id) {
      return slotById[id];
    },
    sync(routinesSnap, debriefsSnap, dtS = 1 / 60) {
      if (disposed) return;

      const safeDt = typeof dtS === 'number' && Number.isFinite(dtS) && dtS > 0 ? dtS : 0;

      if (!routinesSnap || !Array.isArray(routinesSnap.npcs)) {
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

      for (const npcSnap of routinesSnap.npcs) {
        const slot = slotById[npcSnap.id as keyof typeof slotById];
        if (!slot) continue;

        slot.lastSeenGen = syncGen;
        slot.root.visible = true;
        visible += 1;

        const targetYaw = normalizeYaw(npcSnap.facingYaw);
        const dx = npcSnap.x - slot.currentX;
        const dz = npcSnap.z - slot.currentZ;
        const dist = Math.hypot(dx, dz);

        if (!slot.initialized || safeDt >= 0.5 || dist > TELEPORT_SNAP_DISTANCE) {
          slot.currentX = npcSnap.x;
          slot.currentZ = npcSnap.z;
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

        // Deterministic cosmetic gait / breathing motion (zero allocations).
        const isMoving = npcSnap.state === 'moving';
        slot.animPhase += safeDt * (isMoving ? 8.5 : 2.2);
        if (isMoving) {
          slot.bodyGroup.position.y = Math.abs(Math.sin(slot.animPhase)) * 0.035;
          slot.bodyGroup.rotation.x = 0.06;
        } else {
          slot.bodyGroup.position.y = Math.sin(slot.animPhase) * 0.012;
          slot.bodyGroup.rotation.x = 0;
        }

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

        slot.root.userData.npcId = npcSnap.id;
        slot.root.userData.category = npcSnap.category;
        slot.root.userData.state = npcSnap.state;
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
