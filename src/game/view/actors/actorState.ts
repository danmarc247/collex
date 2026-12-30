import type * as THREE from 'three/webgpu';
import { CHARACTERS, type CharacterId } from '../../../engine/assets/manifest';
import type { EnemyKind } from '../../../sim/level';
import type { SkinnedEnemy } from './anim-table';
import type { EnemyAnimMemory } from './animate';
import type { BossFigure } from './bossFigure';
import type { BossModelSpec } from './bossModels';
import type { CastMember } from './cast';
import type { CharacterRig } from './character';
import type { SciFiChassis } from './enemyMesh';
import type { HeroLean } from './heroLean';
import type { HeroVisual } from './heroMesh';
import type { HeroMotion } from './heroMotion';
import type { KitBody } from './kits';
import type { Reactions } from './reactions';
import type { Floating } from './reactions/floating';
import type { Role } from './roles';
import type { Lag } from './secondary/lag';
import type { Stance } from './stance';
import type { DroneTilt } from './stance/droneStance';
import { PLAYER_HEIGHT } from './tuning';

export type ActorType = 'player' | 'enemy' | 'cast';

export interface Actor {
  ent: number;
  type: ActorType;
  role: Role;
  meshId: CharacterId;
  /** Where its rig goes back to, see `rigKey`. */
  rigKey: string;
  rig: CharacterRig;
  kind: EnemyKind | null;
  elite: boolean;
  /** Size factor of the species. A corpse keeps it. */
  size: number;
  /** Figure height in metres. */
  height: number;
  seed: number;
  weaponKey: string;
  weapon: THREE.Object3D | null;
  ornament: THREE.Object3D | null;
  heroVisual?: HeroVisual | null;
  heroLean?: HeroLean;
  heroMotion?: HeroMotion;
  /** How an enemy that floats hangs in the air (stance/droneStance.ts). */
  tilt?: DroneTilt | null;
  sciFiChassis?: SciFiChassis | null;
  /** The same object as `sciFiChassis` when this is a named enemy. */
  kit: KitBody | null;
  /** How a minor enemy on two legs holds itself over its clip. */
  stance?: Stance | null;
  /** What hits, deaths and entrances do to a minor enemy: on a skeleton, or hanging in the air. */
  reactions?: Reactions | null;
  floating?: Floating | null;
  /** How far its strips, spines and claws are behind (secondary/). */
  lag?: Lag | null;
  bossSpec?: BossModelSpec | null;
  bossVisual?: BossFigure | null;
  /** Sum of the active `AILMENT_BIT` flags; 0 for everyone but living enemies. */
  ailments: number;
  flashT0: number;
  flinchT0: number;
  mem: EnemyAnimMemory;
  windup: number;
  dodgeAngle: number;
  corpse: boolean;
  deathStep: number;
  deathTilt: number;
  deathFlash: number;
  deathFinished: boolean;
  seen: number;
  dist2: number;
  x: number;
  z: number;
  cast: CastMember | null;
  frameSkip: number;
  castingShadow: boolean;
  onScreen: boolean;
}

export const ENEMY_WEAPON_KEY: Record<SkinnedEnemy, string> = {
  standin: 'enemy:standin',
  runner: 'enemy:runner',
  enforcer: 'enemy:enforcer',
  heretic: 'enemy:heretic',
  understudy: 'enemy:understudy',
};

/** Name of a kind of rig in the pool: the lean skeleton (leanRig.ts) or the short one of the source file. */
export const rigKey = (meshId: CharacterId, lean: boolean): string => (lean ? meshId : `${meshId}:stock`);

export function figureScale(meshId: CharacterId, mul: number): number {
  return (PLAYER_HEIGHT / CHARACTERS[meshId].height) * mul;
}

export interface ActorRoster {
  frameNo: number;
  activeBossSpec: BossModelSpec;
  castKeys: number[];
  playerActor: Actor | null;
}
