/** The shared parts, one person, and the view itself. */
import type * as THREE from 'three/webgpu';
import type { HubCrewId, HubNpcCategory } from '../../../../sim/npc/crewCast';
import type { DebriefBeaconsSnapshot } from '../../../../sim/npc/hubProgression';
import type { Sway } from '../people/sway';
import type { FigureSkin } from '../skin/maps';
import type { CrewPose } from './crewWork';

export type HubNpcSharedMaterialKey = 'silhouette';

export interface SharedHubNpcCache {
  /** Whether the material draws the contour that `silhouetteBatch` then carries. */
  readonly contours: boolean;
  /** The maps the material draws with. */
  readonly skin: FigureSkin | null;
  readonly materials: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly silhouettes: Readonly<Record<HubCrewId, THREE.BufferGeometry>>;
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
  idlePhase: number;
  strideWeight: number;
  beaconPhase: number;
  beaconIntensity: number;
  lastSeenGen: number;
  silhouetteInstanceId: number;
  batchVisible: boolean;
  /** Shows the far version. */
  far: boolean;
  /** Seconds this person has stood, how much of the work shows (0 to 1), its time and its pose (attention.ts). */
  stood: number;
  work: number;
  workTime: number;
  readonly pose: CrewPose;
  /** The player is near enough to be looked at. */
  noticed: boolean;
  headYaw: number;
  headNod: number;
  /** Swing of what hangs from the suit, and how much of it this gear shows. */
  readonly sway: Sway;
  readonly slack: number;
}

export interface HubNpcView {
  readonly group: THREE.Group;
  readonly slots: readonly HubNpcSlot[];
  readonly silhouetteBatch: THREE.BatchedMesh;
  readonly beaconMesh: THREE.InstancedMesh;
  /** By `Npc` id. */
  getSlot(npcId: string): HubNpcSlot;
  sync(
    npcs: readonly HubNpcPose[] | null | undefined,
    debriefsSnap?: DebriefBeaconsSnapshot | null | undefined,
    dtS?: number,
    /** Where the hero stands while the camera looks closely at something: whoever is near is not drawn. */
    closeUpAt?: { readonly x: number; readonly z: number } | null,
    /** Where the player is: people far from there show their far version. Without it everybody is near. */
    playerAt?: { readonly x: number; readonly z: number } | null,
    /** Reduced motion: nobody works, nothing swings. */
    still?: boolean,
  ): void;
  visibleCount(): number;
  activeBeaconCount(): number;
  dispose(): void;
}
