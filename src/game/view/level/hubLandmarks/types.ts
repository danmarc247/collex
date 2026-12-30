/** What the two rigs return. */

import type * as THREE from 'three/webgpu';

export interface HubLandmarksRig {
  readonly group: THREE.Group;
  readonly conduitsMesh: THREE.InstancedMesh;
  readonly zoneMarkersMesh: THREE.InstancedMesh;
  readonly lightboxHousingMesh: THREE.InstancedMesh;
  readonly lightboxTubeMesh: THREE.InstancedMesh;
  readonly ceilingBafflesMesh: THREE.InstancedMesh;
  readonly dioramaGroup: THREE.Group;
  readonly dioramaPedestalMesh: THREE.Mesh;
  readonly dioramaHologramMesh: THREE.Mesh;
  readonly dioramaWingNodesMesh: THREE.InstancedMesh;
  readonly dioramaBossCoreMesh: THREE.Mesh;
  readonly skylightRainMesh: THREE.InstancedMesh;
  readonly steamVentsMesh: THREE.InstancedMesh;
  syncDiorama(wingsCleared: number, bossDefeated: boolean, dtS: number, reduceFlashing?: boolean): void;
  dispose(): void;
  drawCallEstimate(): number;
}

export interface FoundryHubLandmarksRig {
  /** The map projector is read. */
  readonly ready: Promise<void>;
  readonly group: THREE.Group;
  readonly dioramaGroup: THREE.Group;
  readonly dioramaPedestalMesh: THREE.Mesh;
  readonly dioramaHologramMesh: THREE.Mesh;
  readonly dioramaZoneNodesMesh: THREE.InstancedMesh;
  readonly dioramaCapstoneCoreMesh: THREE.Mesh;
  syncDiorama(zonesCleared: number, capstoneDefeated: boolean, dtS: number, reduceFlashing?: boolean): void;
  dispose(): void;
}
