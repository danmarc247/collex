/** Builds one person: body and beacon (standalone for dialogueRoom, or transform-only for BatchedMesh view). */
import * as THREE from 'three/webgpu';
import type { HubCrewId } from '../../../../sim/npc/crewCast';
import { createSway } from '../people/sway';
import { createCrewPose } from './crewWork';
import { BEACON_BASE_Y, BEACON_COLOR_HEX, BEACON_EMISSIVE_BASE, HUB_NPC_PROFILES } from './profiles.data';
import type { HubNpcRuntimeSlot, SharedHubNpcCache } from './types';

function makeMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  castShadow: boolean,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  return mesh;
}

export interface CreateNpcSlotOptions {
  /** When true, omits per-slot meshes because `view.ts` renders all slots via BatchedMesh / InstancedMesh. */
  readonly batched?: boolean;
  /** Shared view-owned beacon material (used in batched mode for triad metadata). */
  readonly sharedBeaconMat?: THREE.MeshStandardNodeMaterial | null;
}

export function createNpcSlot(
  npcId: string,
  id: HubCrewId,
  cache: SharedHubNpcCache,
  options?: CreateNpcSlotOptions,
): HubNpcRuntimeSlot {
  const batched = options?.batched ?? false;
  const profile = HUB_NPC_PROFILES[id];
  const root = new THREE.Group();
  root.name = `hub_npc_${npcId}`;
  root.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `hub_npc_body_${id}`;
  bodyGroup.scale.set(profile.bodyScale[0], profile.bodyScale[1], profile.bodyScale[2]);

  if (!batched) {
    const silhouetteMesh = makeMesh(
      `${id}_silhouette`,
      cache.geometries.silhouettes[id],
      cache.materials.silhouette,
      true,
    );
    bodyGroup.add(silhouetteMesh);
  }

  root.add(bodyGroup);

  let beaconGroup: THREE.Group | null = null;
  let beaconDiamond: THREE.Mesh | null = null;
  let beaconDot: THREE.Mesh | null = null;
  let beaconMat: THREE.MeshStandardNodeMaterial | null = null;

  if (profile.category === 'triad') {
    beaconGroup = new THREE.Group();
    beaconGroup.name = `hub_npc_beacon_${id}`;
    beaconGroup.position.set(0, BEACON_BASE_Y, 0);
    beaconGroup.visible = false;

    if (batched) {
      beaconMat = options?.sharedBeaconMat ?? null;
    } else {
      beaconMat = new THREE.MeshStandardNodeMaterial({
        color: BEACON_COLOR_HEX,
        emissive: BEACON_COLOR_HEX,
        emissiveIntensity: BEACON_EMISSIVE_BASE,
        roughness: 0.2,
        metalness: 0.15,
        side: THREE.DoubleSide,
      });
      beaconMat.name = `hub_npc_beacon_mat_${id}`;

      const beaconMesh = makeMesh(`hub_npc_beacon_mesh_${id}`, cache.geometries.beacon, beaconMat, false);
      beaconDiamond = beaconMesh;
      beaconDot = beaconMesh;
      beaconGroup.add(beaconMesh);
    }

    root.add(beaconGroup);
  }

  return {
    npcId,
    id,
    category: profile.category,
    root,
    bodyGroup,
    beaconGroup,
    beaconDiamond,
    beaconDot,
    beaconMat,
    initialized: false,
    currentX: 0,
    currentZ: 0,
    currentYaw: 0,
    animPhase: 0,
    idlePhase: 0,
    strideWeight: 0,
    beaconPhase: 0,
    beaconIntensity: BEACON_EMISSIVE_BASE,
    lastSeenGen: -1,
    silhouetteInstanceId: -1,
    batchVisible: false,
    far: false,
    stood: 0,
    work: 0,
    workTime: 0,
    pose: createCrewPose(),
    noticed: false,
    headYaw: 0,
    headNod: 0,
    sway: createSway(),
    // The courier's load is heavy and held with both hands.
    slack: id === 'crate_courier' ? 0.22 : 1,
  };
}
