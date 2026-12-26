/** The telemetry wall of Outpost I: a steel board with one instanced plaque & seal per Sector 01 Zone. */
import { color, float, instancedDynamicBufferAttribute, mix } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createDisposalBag } from '../../../engine/disposalBag';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import { SECTOR_01_ZONE_IDS, type Sector01ZoneId } from '../../../sim/npc/hubProgression';
import { TELEMETRY_WALL_SPOT } from '../../contracts/telemetryWall';

const PLAQUE_PITCH = 0.66;
const DARK = 0x10151b;
const LIT = 0x2c9aa0;
const ZONE_COUNT = SECTOR_01_ZONE_IDS.length;

const darkColor = new THREE.Color(DARK);
const litColor = new THREE.Color(LIT);
const tmpMatrix = new THREE.Matrix4();

export interface HubTelemetryWallRig {
  readonly group: THREE.Group;
  readonly plaquesMesh: THREE.InstancedMesh;
  readonly sealsMesh: THREE.InstancedMesh;
  /** Lights the plaque of each cleared Zone and raises its seal. */
  sync(cleared: readonly Sector01ZoneId[]): void;
  dispose(): void;
}

export function createHubTelemetryWall(parent: THREE.Object3D): HubTelemetryWallRig {
  const group = new THREE.Group();
  group.name = 'hub_telemetry_wall';
  group.position.set(TELEMETRY_WALL_SPOT.x, 1.55, TELEMETRY_WALL_SPOT.z);

  const bag = createDisposalBag();
  const frameGeo = bag.geometry(new THREE.BoxGeometry(2.2, 1.1, 0.1));
  const plaqueGeo = bag.geometry(new THREE.BoxGeometry(0.52, 0.78, 0.05));
  const sealGeo = bag.geometry(new THREE.OctahedronGeometry(0.15, 0));

  const steel = bag.material(
    new THREE.MeshStandardNodeMaterial({ color: 0x3a434e, roughness: 0.62, metalness: 0.5 }),
  );
  steel.name = 'hub_telemetry_frame_mat';

  const litArray = new Float32Array(ZONE_COUNT);
  const litAttr = new THREE.InstancedBufferAttribute(litArray, 1);
  const litNode = instancedDynamicBufferAttribute<'float'>(litAttr, 'float');

  const plaqueMat = bag.material(new THREE.MeshStandardNodeMaterial({ color: 0xffffff }));
  plaqueMat.name = 'hub_telemetry_plaque_mat';
  plaqueMat.roughnessNode = mix(float(0.8), float(0.6), litNode);
  plaqueMat.metalnessNode = mix(float(0.2), float(0.0), litNode);
  plaqueMat.emissiveNode = color(LIT).mul(litNode.mul(0.7));

  const sealMat = bag.material(
    new THREE.MeshStandardNodeMaterial({ color: 0xe8e2d2, roughness: 0.55, metalness: 0.3 }),
  );
  sealMat.name = 'hub_telemetry_seal_mat';

  const frameMesh = new THREE.Mesh(frameGeo, steel);
  frameMesh.name = 'telemetry_frame';

  const plaquesMesh = bag.instanced(new THREE.InstancedMesh(plaqueGeo, plaqueMat, ZONE_COUNT));
  plaquesMesh.name = 'telemetry_plaques';
  plaquesMesh.userData.zoneIds = SECTOR_01_ZONE_IDS;
  plaquesMesh.userData.litAttr = litAttr;

  // The seal is the second sign beside the light, for players who cannot tell the colours apart.
  const sealsMesh = bag.instanced(new THREE.InstancedMesh(sealGeo, sealMat, ZONE_COUNT));
  sealsMesh.name = 'telemetry_seals';
  sealsMesh.count = 0;
  sealsMesh.visible = false;
  sealsMesh.frustumCulled = false;

  const slotX = new Float32Array(ZONE_COUNT);
  for (let i = 0; i < ZONE_COUNT; i++) {
    const x = (i - (ZONE_COUNT - 1) / 2) * PLAQUE_PITCH;
    slotX[i] = x;
    tmpMatrix.makeTranslation(x, 0, 0.07);
    plaquesMesh.setMatrixAt(i, tmpMatrix);
    plaquesMesh.setColorAt(i, darkColor);
  }
  plaquesMesh.instanceMatrix.needsUpdate = true;
  if (plaquesMesh.instanceColor) plaquesMesh.instanceColor.needsUpdate = true;

  group.add(frameMesh, plaquesMesh, sealsMesh);
  parent.add(group);
  freezeStaticSubtree(group);

  let lastMask = 0;
  let disposed = false;

  return {
    group,
    plaquesMesh,
    sealsMesh,
    sync(cleared) {
      if (disposed) return;
      let mask = 0;
      for (let i = 0; i < ZONE_COUNT; i++) {
        const id = SECTOR_01_ZONE_IDS[i];
        if (id !== undefined && cleared.includes(id)) mask |= 1 << i;
      }
      if (mask === lastMask) return;
      lastMask = mask;

      let sealCount = 0;
      for (let i = 0; i < ZONE_COUNT; i++) {
        const on = (mask & (1 << i)) !== 0;
        plaquesMesh.setColorAt(i, on ? litColor : darkColor);
        litArray[i] = on ? 1 : 0;
        if (on) {
          tmpMatrix.makeTranslation(slotX[i] ?? 0, 0.08, 0.12);
          sealsMesh.setMatrixAt(sealCount, tmpMatrix);
          sealCount += 1;
        }
      }
      if (plaquesMesh.instanceColor) plaquesMesh.instanceColor.needsUpdate = true;
      litAttr.needsUpdate = true;

      sealsMesh.count = sealCount;
      sealsMesh.visible = sealCount > 0;
      if (sealCount > 0) {
        sealsMesh.instanceMatrix.clearUpdateRanges();
        sealsMesh.instanceMatrix.addUpdateRange(0, sealCount * 16);
        sealsMesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      sealsMesh.count = 0;
      sealsMesh.visible = false;
      group.removeFromParent();
      bag.dispose();
    },
  };
}
