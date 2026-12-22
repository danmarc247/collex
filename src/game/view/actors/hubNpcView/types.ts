/** The shared parts, one person, and the view itself. */
import type * as THREE from 'three/webgpu';
import type { DebriefBeaconsSnapshot } from '../../../../sim/npc/hubProgression';
import type { HubNpcCategory, HubRoutineNpcId, HubRoutinesSnapshot } from '../../../../sim/npc/hubRoutines';

export type HubNpcSharedMaterialKey =
  | 'silhouette'
  | 'pellAccent'
  | 'solisOptic'
  | 'krollOptic'
  | 'sweeperAccent'
  | 'runnerOptic'
  | 'courierHazard';

export interface SharedHubNpcCache {
  readonly materials: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly silhouettes: Readonly<Record<HubRoutineNpcId, THREE.BufferGeometry>>;
    readonly accents: Readonly<Record<HubRoutineNpcId, THREE.BufferGeometry>>;
    readonly beacon: THREE.BufferGeometry;
  };
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

export interface HubNpcSlot {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly root: THREE.Group;
  readonly bodyGroup: THREE.Group;
  readonly equipmentGroup: THREE.Group;
  readonly beaconGroup: THREE.Group | null;
  readonly beaconDiamond: THREE.Mesh | null;
  readonly beaconDot: THREE.Mesh | null;
  readonly beaconMat: THREE.MeshStandardNodeMaterial | null;
}

export interface HubNpcRuntimeSlot extends HubNpcSlot {
  initialized: boolean;
  currentX: number;
  currentZ: number;
  currentYaw: number;
  animPhase: number;
  beaconPhase: number;
  lastSeenGen: number;
}

export interface HubNpcView {
  readonly group: THREE.Group;
  readonly slots: readonly HubNpcSlot[];
  getSlot(id: HubRoutineNpcId): HubNpcSlot;
  sync(
    routinesSnap: HubRoutinesSnapshot | null | undefined,
    debriefsSnap?: DebriefBeaconsSnapshot | null | undefined,
    dtS?: number,
  ): void;
  visibleCount(): number;
  activeBeaconCount(): number;
  dispose(): void;
}
