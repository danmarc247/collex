import type { PaintId } from '../../world/events';
import type { CoverIntegrity, CoverLootTable, CoverTier, SectorNumber } from './tuning.data';

export interface WallBox {
  readonly id: string;
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
}

export interface TrapUnit {
  readonly id: string;
  readonly kind: 'player' | 'enemy';
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  vz: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  speedMult: number;
  burnBuildup: number;
  burnActive: boolean;
  burnSteps: number;
  burnTickTimer: number;
  coldBuildup: number;
  frozen: boolean;
  frozenSteps: number;
  shockBuildup: number;
  shockActive: boolean;
  shockSteps: number;
  stagger: number;
  staggered: boolean;
  staggerSteps: number;
  obscured: boolean;
}

export interface SlagCanister {
  readonly id: string;
  readonly sector: SectorNumber;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hp: number;
  readonly maxHp: number;
  ignitionBuildup: number;
  readonly ignitionThreshold: number;
  fuseSteps: number;
  /** Length of the running fuse, for the marker on the floor. */
  fuseTotal: number;
  detonated: boolean;
  readonly blastRadius: number;
  readonly damage: number;
  readonly burnBuildup: number;
}

export interface CoolantConduit {
  readonly id: string;
  readonly sector: SectorNumber;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hp: number;
  readonly maxHp: number;
  ruptured: boolean;
  readonly poolRadius: number;
  readonly poolDurationSteps: number;
  readonly speedMult: number;
  readonly coldBuildupPerStep: number;
}

export interface CoolantPool {
  readonly id: string;
  readonly sourceId: string | null;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  remainingSteps: number;
  readonly totalSteps: number;
  readonly speedMult: number;
  readonly coldBuildupPerStep: number;
  expired: boolean;
}

export interface PressureVent {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly range: number;
  readonly halfWidth: number;
  readonly intervalSteps: number;
  readonly activeSteps: number;
  readonly phaseSteps: number;
  elapsedSteps: number;
  active: boolean;
  activeRemainingSteps: number;
  readonly stagger: number;
  readonly knockback: number;
  readonly damage: number;
  readonly obscureRadius: number;
  readonly hitUnitIdsThisBurst: string[];
  enabled: boolean;
}

export interface ArcPylon {
  readonly id: string;
  readonly ax: number;
  readonly az: number;
  readonly bx: number;
  readonly bz: number;
  readonly beamWidth: number;
  armed: boolean;
  cooldownSteps: number;
  readonly rearmSteps: number;
  readonly shockBuildup: number;
  readonly damage: number;
  readonly chainRange: number;
  readonly maxChains: number;
  readonly chainDamageFalloff: number;
  readonly chainShockFalloff: number;
  enabled: boolean;
}

export interface DestructibleCover {
  readonly id: string;
  readonly tier: CoverTier;
  readonly sector: SectorNumber;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hp: number;
  readonly maxHp: number;
  readonly shatterThreshold: number;
  integrity: CoverIntegrity;
  solid: boolean;
  blocksLos: boolean;
  blocksProjectiles: boolean;
  readonly debrisCount: number;
  readonly paintDrop: PaintId | null;
  readonly lootTable: CoverLootTable;
}

export interface DebrisPiece {
  readonly index: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly spin: number;
  readonly scale: number;
}

export interface TrapLootEntry {
  readonly what: 'scrip' | 'tape' | 'stim' | 'redaction';
  readonly amount: number;
}

export interface ArcChainTarget {
  readonly fromUnitId: string;
  readonly toUnitId: string;
  readonly damage: number;
  readonly shockBuildup: number;
}

export type TrapSimEvent =
  | { type: 'slagIgnited'; canisterId: string; x: number; z: number; fuseSteps: number }
  | {
      type: 'slagDetonated';
      canisterId: string;
      x: number;
      z: number;
      radius: number;
      damage: number;
      affectedUnitIds: string[];
      chainedCanisterIds: string[];
    }
  | {
      type: 'coolantRuptured';
      conduitId: string;
      poolId: string;
      x: number;
      z: number;
      radius: number;
      durationSteps: number;
    }
  | { type: 'coolantPoolExpired'; poolId: string; x: number; z: number }
  | { type: 'coolantSlowApplied'; poolId: string; unitId: string; speedMult: number; coldBuildup: number }
  | { type: 'unitFrozen'; unitId: string; durationSteps: number }
  | {
      type: 'pressureVentStart';
      ventId: string;
      x: number;
      z: number;
      dirX: number;
      dirZ: number;
      range: number;
      effectiveRange: number;
    }
  | { type: 'pressureVentEnd'; ventId: string; x: number; z: number }
  | {
      type: 'pressureVentHit';
      ventId: string;
      unitId: string;
      stagger: number;
      knockbackX: number;
      knockbackZ: number;
      damage: number;
    }
  | {
      type: 'arcPylonTriggered';
      pylonId: string;
      triggerUnitId: string;
      shockBuildup: number;
      damage: number;
      chainTargets: ArcChainTarget[];
    }
  | { type: 'arcPylonRearmed'; pylonId: string }
  | {
      type: 'coverDamaged';
      coverId: string;
      damage: number;
      hpRemaining: number;
      maxHp: number;
      integrity: CoverIntegrity;
    }
  | {
      type: 'coverShattered';
      coverId: string;
      x: number;
      z: number;
      hpRemaining: number;
      shatterThreshold: number;
    }
  | { type: 'coverDestroyed'; coverId: string; tier: CoverTier; x: number; z: number }
  | { type: 'debrisDispersed'; coverId: string; x: number; z: number; pieces: DebrisPiece[] }
  | { type: 'paintDrop'; sourceId: string; x: number; z: number; radius: number; paint: PaintId }
  | { type: 'lootDrop'; sourceId: string; x: number; z: number; drops: TrapLootEntry[] }
  | {
      type: 'projectilePenetrated';
      projectileId: string;
      coverId: string;
      initialDamage: number;
      carriedDamage: number;
      attenuation: number;
      hitUnitIds: string[];
    }
  | {
      type: 'unitDamaged';
      unitId: string;
      sourceType: 'slag' | 'vent' | 'arc' | 'projectile';
      sourceId: string;
      amount: number;
      hpRemaining: number;
      killed: boolean;
    }
  | {
      type: 'ailmentBuildup';
      unitId: string;
      ailment: 'burn' | 'cold' | 'shock';
      buildup: number;
      triggered: boolean;
      sourceId: string;
    };

export interface TrapSimState {
  readonly seed: number;
  tick: number;
  sector: SectorNumber;
  readonly walls: WallBox[];
  readonly units: TrapUnit[];
  readonly slagCanisters: SlagCanister[];
  readonly coolantConduits: CoolantConduit[];
  readonly coolantPools: CoolantPool[];
  readonly pressureVents: PressureVent[];
  readonly arcPylons: ArcPylon[];
  readonly covers: DestructibleCover[];
  readonly events: TrapSimEvent[];
  nextPoolSeq: number;
}
