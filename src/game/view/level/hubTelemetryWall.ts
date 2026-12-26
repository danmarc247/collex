/** The telemetry wall of Outpost I: a steel board with one plaque per Sector 01 Zone. */
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import { SECTOR_01_ZONE_IDS, type Sector01ZoneId } from '../../../sim/npc/hubProgression';
import { TELEMETRY_WALL_SPOT } from '../../contracts/telemetryWall';

const PLAQUE_PITCH = 0.66;
const DARK = 0x10151b;
const LIT = 0x2c9aa0;

export interface HubTelemetryWallRig {
  readonly group: THREE.Group;
  /** Lights the plaque of each cleared Zone and raises its seal. */
  sync(cleared: readonly Sector01ZoneId[]): void;
  dispose(): void;
}

export function createHubTelemetryWall(parent: THREE.Object3D): HubTelemetryWallRig {
  const group = new THREE.Group();
  group.name = 'hub_telemetry_wall';
  group.position.set(TELEMETRY_WALL_SPOT.x, 1.55, TELEMETRY_WALL_SPOT.z);

  const frameGeo = new THREE.BoxGeometry(2.2, 1.1, 0.1);
  const plaqueGeo = new THREE.BoxGeometry(0.52, 0.78, 0.05);
  const sealGeo = new THREE.OctahedronGeometry(0.15, 0);
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0x3a434e, roughness: 0.62, metalness: 0.5 });
  const dark = new THREE.MeshStandardNodeMaterial({ color: DARK, roughness: 0.8, metalness: 0.2 });
  const lit = new THREE.MeshStandardNodeMaterial({
    color: LIT,
    emissive: LIT,
    emissiveIntensity: 0.7,
    roughness: 0.6,
  });
  const sealMat = new THREE.MeshStandardNodeMaterial({ color: 0xe8e2d2, roughness: 0.55, metalness: 0.3 });

  group.add(new THREE.Mesh(frameGeo, steel));
  const plaques = SECTOR_01_ZONE_IDS.map((id, i) => {
    const x = (i - (SECTOR_01_ZONE_IDS.length - 1) / 2) * PLAQUE_PITCH;
    const plaque = new THREE.Mesh(plaqueGeo, dark);
    plaque.name = `plaque_${id}`;
    plaque.position.set(x, 0, 0.07);
    // The seal is the second sign beside the light, for players who cannot tell the colours apart.
    const seal = new THREE.Mesh(sealGeo, sealMat);
    seal.name = `seal_${id}`;
    seal.position.set(x, 0.08, 0.12);
    seal.visible = false;
    group.add(plaque, seal);
    return { id, plaque, seal };
  });
  parent.add(group);
  freezeStaticSubtree(group);

  return {
    group,
    sync(cleared) {
      for (const { id, plaque, seal } of plaques) {
        const on = cleared.includes(id);
        plaque.material = on ? lit : dark;
        seal.visible = on;
      }
    },
    dispose() {
      group.removeFromParent();
      for (const part of [frameGeo, plaqueGeo, sealGeo, steel, dark, lit, sealMat]) part.dispose();
    },
  };
}
