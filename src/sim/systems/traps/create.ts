import { round4 } from '../../math/rounding';
import type { PaintId } from '../../world/events';
import { clamp } from '../internal';
import { normalizeDir } from './geometry';
import {
  COVER_TIER_SPECS,
  type CoverIntegrity,
  type CoverLootTable,
  type CoverTier,
  HAZARD_TUNING,
  SECTOR_HAZARD_SCALES,
  type SectorNumber,
} from './tuning.data';
import type {
  ArcPylon,
  CoolantConduit,
  CoolantPool,
  DestructibleCover,
  PressureVent,
  SlagCanister,
  TrapSimState,
  TrapUnit,
  WallBox,
} from './types';

/** Creates an empty deterministic trap & destructible cover simulation state. */
export function createTrapSimState(
  opts: { seed?: number; sector?: SectorNumber; walls?: readonly WallBox[] } = {},
): TrapSimState {
  return {
    seed: opts.seed ?? 7,
    tick: 0,
    sector: opts.sector ?? 1,
    walls: opts.walls ? [...opts.walls] : [],
    units: [],
    slagCanisters: [],
    coolantConduits: [],
    coolantPools: [],
    pressureVents: [],
    arcPylons: [],
    covers: [],
    events: [],
    nextPoolSeq: 1,
  };
}

export function addTrapUnit(
  state: TrapSimState,
  opts: {
    id: string;
    kind?: 'player' | 'enemy';
    x: number;
    z: number;
    radius?: number;
    hp?: number;
    maxHp?: number;
  },
): TrapUnit {
  const maxHp = opts.maxHp ?? opts.hp ?? 100;
  const unit: TrapUnit = {
    id: opts.id,
    kind: opts.kind ?? 'enemy',
    x: opts.x,
    z: opts.z,
    prevX: opts.x,
    prevZ: opts.z,
    vx: 0,
    vz: 0,
    radius: opts.radius ?? 0.4,
    hp: opts.hp ?? maxHp,
    maxHp,
    alive: (opts.hp ?? maxHp) > 0,
    speedMult: 1,
    burnBuildup: 0,
    burnActive: false,
    burnSteps: 0,
    burnTickTimer: 0,
    coldBuildup: 0,
    frozen: false,
    frozenSteps: 0,
    shockBuildup: 0,
    shockActive: false,
    shockSteps: 0,
    stagger: 0,
    staggered: false,
    staggerSteps: 0,
    obscured: false,
  };
  state.units.push(unit);
  return unit;
}

export function addSlagCanister(
  state: TrapSimState,
  opts: {
    id: string;
    x: number;
    z: number;
    hp?: number;
    radius?: number;
    blastRadius?: number;
    damage?: number;
    burnBuildup?: number;
    ignitionThreshold?: number;
    sector?: SectorNumber;
  },
): SlagCanister {
  const sector = opts.sector ?? state.sector;
  const scale = SECTOR_HAZARD_SCALES[sector];
  const maxHp = opts.hp ?? Math.round(HAZARD_TUNING.slag.hp * scale.hpMult);
  const canister: SlagCanister = {
    id: opts.id,
    sector,
    x: opts.x,
    z: opts.z,
    radius: opts.radius ?? HAZARD_TUNING.slag.radius,
    hp: maxHp,
    maxHp,
    ignitionBuildup: 0,
    ignitionThreshold: opts.ignitionThreshold ?? HAZARD_TUNING.slag.ignitionThreshold,
    fuseSteps: -1,
    fuseTotal: 0,
    detonated: false,
    blastRadius: opts.blastRadius ?? HAZARD_TUNING.slag.blastRadius,
    damage: opts.damage ?? round4(HAZARD_TUNING.slag.damage * scale.damageMult),
    burnBuildup: opts.burnBuildup ?? round4(HAZARD_TUNING.slag.burnBuildup * scale.buildupMult),
  };
  state.slagCanisters.push(canister);
  return canister;
}

export function addCoolantConduit(
  state: TrapSimState,
  opts: {
    id: string;
    x: number;
    z: number;
    hp?: number;
    radius?: number;
    poolRadius?: number;
    poolDurationSteps?: number;
    speedMult?: number;
    coldBuildupPerStep?: number;
    sector?: SectorNumber;
  },
): CoolantConduit {
  const sector = opts.sector ?? state.sector;
  const scale = SECTOR_HAZARD_SCALES[sector];
  const maxHp = opts.hp ?? Math.round(HAZARD_TUNING.coolant.conduitHp * scale.hpMult);
  const conduit: CoolantConduit = {
    id: opts.id,
    sector,
    x: opts.x,
    z: opts.z,
    radius: opts.radius ?? HAZARD_TUNING.coolant.conduitRadius,
    hp: maxHp,
    maxHp,
    ruptured: false,
    poolRadius: opts.poolRadius ?? HAZARD_TUNING.coolant.poolRadius,
    poolDurationSteps: opts.poolDurationSteps ?? HAZARD_TUNING.coolant.poolDurationSteps,
    speedMult: opts.speedMult ?? HAZARD_TUNING.coolant.speedMult,
    coldBuildupPerStep:
      opts.coldBuildupPerStep ?? round4(HAZARD_TUNING.coolant.coldBuildupPerStep * scale.buildupMult),
  };
  state.coolantConduits.push(conduit);
  return conduit;
}

export function addCoolantPool(
  state: TrapSimState,
  opts: {
    id?: string;
    sourceId?: string | null;
    x: number;
    z: number;
    radius?: number;
    durationSteps?: number;
    speedMult?: number;
    coldBuildupPerStep?: number;
  },
): CoolantPool {
  const durationSteps = opts.durationSteps ?? HAZARD_TUNING.coolant.poolDurationSteps;
  const id = opts.id ?? `coolant_pool_${state.nextPoolSeq++}`;
  const pool: CoolantPool = {
    id,
    sourceId: opts.sourceId ?? null,
    x: opts.x,
    z: opts.z,
    radius: opts.radius ?? HAZARD_TUNING.coolant.poolRadius,
    remainingSteps: durationSteps,
    totalSteps: durationSteps,
    speedMult: opts.speedMult ?? HAZARD_TUNING.coolant.speedMult,
    coldBuildupPerStep: opts.coldBuildupPerStep ?? HAZARD_TUNING.coolant.coldBuildupPerStep,
    expired: false,
  };
  state.coolantPools.push(pool);
  return pool;
}

export function addPressureVent(
  state: TrapSimState,
  opts: {
    id: string;
    x: number;
    z: number;
    dirX: number;
    dirZ: number;
    range?: number;
    halfWidth?: number;
    intervalSteps?: number;
    activeSteps?: number;
    phaseSteps?: number;
    stagger?: number;
    knockback?: number;
    damage?: number;
    obscureRadius?: number;
    enabled?: boolean;
  },
): PressureVent {
  const dir = normalizeDir(opts.dirX, opts.dirZ);
  const scale = SECTOR_HAZARD_SCALES[state.sector];
  const vent: PressureVent = {
    id: opts.id,
    x: opts.x,
    z: opts.z,
    dirX: dir.x,
    dirZ: dir.z,
    range: opts.range ?? HAZARD_TUNING.vent.range,
    halfWidth: opts.halfWidth ?? HAZARD_TUNING.vent.halfWidth,
    intervalSteps: Math.max(1, opts.intervalSteps ?? HAZARD_TUNING.vent.intervalSteps),
    activeSteps: Math.max(1, opts.activeSteps ?? HAZARD_TUNING.vent.activeSteps),
    phaseSteps: opts.phaseSteps ?? 0,
    elapsedSteps: 0,
    active: false,
    activeRemainingSteps: 0,
    stagger: opts.stagger ?? HAZARD_TUNING.vent.stagger,
    knockback: opts.knockback ?? HAZARD_TUNING.vent.knockback,
    damage: opts.damage ?? round4(HAZARD_TUNING.vent.damage * scale.damageMult),
    obscureRadius: opts.obscureRadius ?? HAZARD_TUNING.vent.obscureRadius,
    hitUnitIdsThisBurst: [],
    enabled: opts.enabled ?? true,
  };
  state.pressureVents.push(vent);
  return vent;
}

export function addArcPylon(
  state: TrapSimState,
  opts: {
    id: string;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    beamWidth?: number;
    rearmSteps?: number;
    shockBuildup?: number;
    damage?: number;
    chainRange?: number;
    maxChains?: number;
    chainDamageFalloff?: number;
    chainShockFalloff?: number;
    enabled?: boolean;
  },
): ArcPylon {
  const scale = SECTOR_HAZARD_SCALES[state.sector];
  const pylon: ArcPylon = {
    id: opts.id,
    ax: opts.ax,
    az: opts.az,
    bx: opts.bx,
    bz: opts.bz,
    beamWidth: opts.beamWidth ?? HAZARD_TUNING.arcPylon.beamWidth,
    armed: true,
    cooldownSteps: 0,
    rearmSteps: opts.rearmSteps ?? HAZARD_TUNING.arcPylon.rearmSteps,
    shockBuildup: opts.shockBuildup ?? round4(HAZARD_TUNING.arcPylon.shockBuildup * scale.buildupMult),
    damage: opts.damage ?? round4(HAZARD_TUNING.arcPylon.damage * scale.damageMult),
    chainRange: opts.chainRange ?? HAZARD_TUNING.arcPylon.chainRange,
    maxChains: opts.maxChains ?? HAZARD_TUNING.arcPylon.maxChains,
    chainDamageFalloff: opts.chainDamageFalloff ?? HAZARD_TUNING.arcPylon.chainDamageFalloff,
    chainShockFalloff: opts.chainShockFalloff ?? HAZARD_TUNING.arcPylon.chainShockFalloff,
    enabled: opts.enabled ?? true,
  };
  state.arcPylons.push(pylon);
  return pylon;
}

export function addDestructibleCover(
  state: TrapSimState,
  opts: {
    id: string;
    x: number;
    z: number;
    tier?: CoverTier;
    hp?: number;
    maxHp?: number;
    shatterThreshold?: number;
    radius?: number;
    debrisCount?: number;
    paintDrop?: PaintId | null;
    lootTable?: CoverLootTable;
    sector?: SectorNumber;
    scaleBySector?: boolean;
  },
): DestructibleCover {
  const tier = opts.tier ?? 'industrial_crate';
  const spec = COVER_TIER_SPECS[tier];
  const sector = opts.sector ?? state.sector;
  const mult = opts.scaleBySector ? SECTOR_HAZARD_SCALES[sector].hpMult : 1;
  const maxHp = opts.maxHp ?? Math.round(spec.hp * mult);
  const hp = clamp(opts.hp ?? maxHp, 0, maxHp);
  const shatterThreshold = opts.shatterThreshold ?? Math.round(spec.shatterThreshold * mult);
  const integrity: CoverIntegrity =
    hp <= 0 ? 'destroyed' : hp <= shatterThreshold ? 'shattered' : hp < maxHp ? 'damaged' : 'intact';
  const alive = hp > 0;
  const cover: DestructibleCover = {
    id: opts.id,
    tier,
    sector,
    x: opts.x,
    z: opts.z,
    radius: opts.radius ?? spec.radius,
    hp,
    maxHp,
    shatterThreshold,
    integrity,
    solid: alive,
    blocksLos: alive,
    blocksProjectiles: alive,
    debrisCount: opts.debrisCount ?? spec.debrisCount,
    paintDrop: opts.paintDrop !== undefined ? opts.paintDrop : spec.paintDrop,
    lootTable: opts.lootTable ?? spec.lootTable,
  };
  state.covers.push(cover);
  return cover;
}
