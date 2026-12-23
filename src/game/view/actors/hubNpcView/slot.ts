/** Builds one person: body, accent and beacon. */
import * as THREE from 'three/webgpu';
import type { HubCrewId } from '../../../../sim/npc/crewCast';
import { BEACON_BASE_Y, BEACON_COLOR_HEX, BEACON_EMISSIVE_BASE, HUB_NPC_PROFILES } from './profiles.data';
import type { HubNpcRuntimeSlot, HubNpcSharedMaterialKey, SharedHubNpcCache } from './types';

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

function accentMaterialFor(
  id: HubCrewId,
  mats: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>,
): THREE.MeshStandardNodeMaterial {
  switch (id) {
    case 'pell':
      return mats.pellAccent;
    case 'solis':
      return mats.solisOptic;
    case 'kroll':
      return mats.krollOptic;
    case 'sump_sweeper':
      return mats.sweeperAccent;
    case 'offshift_runner':
      return mats.runnerOptic;
    case 'crate_courier':
      return mats.courierHazard;
  }
}

export function createNpcSlot(npcId: string, id: HubCrewId, cache: SharedHubNpcCache): HubNpcRuntimeSlot {
  const profile = HUB_NPC_PROFILES[id];
  const root = new THREE.Group();
  root.name = `hub_npc_${npcId}`;
  root.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `hub_npc_body_${id}`;
  bodyGroup.scale.set(profile.bodyScale[0], profile.bodyScale[1], profile.bodyScale[2]);

  const silhouetteMesh = makeMesh(
    `${id}_silhouette`,
    cache.geometries.silhouettes[id],
    cache.materials.silhouette,
    true,
  );
  bodyGroup.add(silhouetteMesh);

  const equipmentGroup = new THREE.Group();
  equipmentGroup.name = `hub_npc_equipment_${id}`;
  const accentMesh = makeMesh(
    `${id}_accent`,
    cache.geometries.accents[id],
    accentMaterialFor(id, cache.materials),
    false,
  );
  equipmentGroup.add(accentMesh);

  bodyGroup.add(equipmentGroup);
  root.add(bodyGroup);

  let beaconGroup: THREE.Group | null = null;
  let beaconDiamond: THREE.Mesh | null = null;
  let beaconDot: THREE.Mesh | null = null;
  let beaconMat: THREE.MeshStandardNodeMaterial | null = null;

  if (profile.category === 'triad') {
    beaconMat = new THREE.MeshStandardNodeMaterial({
      color: BEACON_COLOR_HEX,
      emissive: BEACON_COLOR_HEX,
      emissiveIntensity: BEACON_EMISSIVE_BASE,
      roughness: 0.2,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    beaconMat.name = `hub_npc_beacon_mat_${id}`;

    beaconGroup = new THREE.Group();
    beaconGroup.name = `hub_npc_beacon_${id}`;
    beaconGroup.position.set(0, BEACON_BASE_Y, 0);
    beaconGroup.visible = false;

    const beaconMesh = makeMesh(`hub_npc_beacon_mesh_${id}`, cache.geometries.beacon, beaconMat, false);
    beaconDiamond = beaconMesh;
    beaconDot = beaconMesh;

    beaconGroup.add(beaconMesh);
    root.add(beaconGroup);
  }

  return {
    npcId,
    id,
    category: profile.category,
    root,
    bodyGroup,
    equipmentGroup,
    beaconGroup,
    beaconDiamond,
    beaconDot,
    beaconMat,
    initialized: false,
    currentX: 0,
    currentZ: 0,
    currentYaw: 0,
    animPhase: 0,
    beaconPhase: 0,
    lastSeenGen: -1,
  };
}
