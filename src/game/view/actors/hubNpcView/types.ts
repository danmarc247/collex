/** The shared parts, one person, and the view itself. */
import type * as THREE from 'three/webgpu';
import type { HubCrewId, HubNpcCategory } from '../../../../sim/npc/crewCast';
import type { DebriefBeaconsSnapshot } from '../../../../sim/npc/hubProgression';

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
    readonly silhouettes: Readonly<Record<HubCrewId, THREE.BufferGeometry>>;
    readonly accents: Readonly<Record<HubCrewId, THREE.BufferGeometry>>;
    readonly beacon: THREE.BufferGeometry;
  };
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

/** What the view reads of an `Npc`. */
export interface HubNpcPose {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly state: string;
  readonly braced: boolean;
}

export interface HubNpcSlot {
  /** The `Npc` this figure follows. */
  readonly npcId: string;
  /** Which figure it is. */
  readonly id: HubCrewId;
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
  /** By `Npc` id. */
  getSlot(npcId: string): HubNpcSlot;
  sync(
    npcs: readonly HubNpcPose[] | null | undefined,
    debriefsSnap?: DebriefBeaconsSnapshot | null | undefined,
    dtS?: number,
    /** Where the hero stands while the camera looks closely at something: whoever is near is not drawn. */
    closeUpAt?: { readonly x: number; readonly z: number } | null,
  ): void;
  visibleCount(): number;
  activeBeaconCount(): number;
  dispose(): void;
}
