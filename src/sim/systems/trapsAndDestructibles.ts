/**
 * Pure deterministic Environmental Traps & Destructible Cover System (`src/sim/systems/trapsAndDestructibles.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 * All timers, fuses, cooldowns, and hazard cadences advance in fixed `1/60 s` steps (`60` steps = `1 s`).
 *
 * Covers:
 * - Explosive slag canisters (radial fire AoE, burn buildup, 1-step-per-hop chain reaction).
 * - Live coolant conduits & coolant pools (breach -> freezing vapor zone, 40% slow, cold/freeze buildup).
 * - Pressure vents / steam valves (periodic cadence, LoS-blocked linear blast, stagger, knockback, obscuration).
 * - Arc pylons / tripwire arc beacons (corridor beam crossing detection, instant shock, chained lightning arcs).
 * - Destructible cover objects (tiered HP across 5 sectors, shatter threshold, collision & LoS blocking,
 *   deterministic debris dispersal vectors, paint drop & loot drop events, high-caliber bullet penetration).
 */

import type { World } from 'koota';
import { sectorTileset } from '../enemies/tilesets';
import { Paint, type PaintId } from '../events';
import { type Level, Tile } from '../level';
import { createRng, deriveSeed } from '../rng';
import { type Sim, STEP } from '../sim';
import { Body, Health, Player, Position } from '../traits';
import { isFoundryGround } from '../zones/foundryGround';
import { evaluateSlagVentExposure } from './act2FoundryHazards';
import { applyAilmentBuildup } from './ailments';
import { moveCircle } from './collide';
import { hurtPlayer } from './combat';
import { must, run, type SimInternal } from './internal';

export const TRAP_STEP_S = STEP;

export const SECTOR_NUMBERS = [1, 2, 3, 4, 5] as const;
export type SectorNumber = (typeof SECTOR_NUMBERS)[number];

export interface SectorHazardScale {
  readonly sector: SectorNumber;
  readonly label: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly buildupMult: number;
}

export const SECTOR_HAZARD_SCALES: Readonly<Record<SectorNumber, SectorHazardScale>> = Object.freeze({
  1: Object.freeze({
    sector: 1,
    label: 'Projection Sanctuary',
    hpMult: 1,
    damageMult: 1,
    buildupMult: 1,
  }),
  2: Object.freeze({
    sector: 2,
    label: 'Foundry',
    hpMult: 1.15,
    damageMult: 1.2,
    buildupMult: 1.1,
  }),
  3: Object.freeze({
    sector: 3,
    label: 'Gallery',
    hpMult: 1.3,
    damageMult: 1.35,
    buildupMult: 1.2,
  }),
  4: Object.freeze({
    sector: 4,
    label: 'Bleached Space',
    hpMult: 1.5,
    damageMult: 1.55,
    buildupMult: 1.3,
  }),
  5: Object.freeze({
    sector: 5,
    label: 'Collapse Zone',
    hpMult: 1.75,
    damageMult: 1.8,
    buildupMult: 1.45,
  }),
});

export const COVER_TIERS = [
  'wood_crate',
  'industrial_crate',
  'reinforced_crate',
  'slag_barrier',
  'vault_bulkhead',
] as const;

export type CoverTier = (typeof COVER_TIERS)[number];
export type CoverIntegrity = 'intact' | 'damaged' | 'shattered' | 'destroyed';
export type CoverLootTable = 'none' | 'crate' | 'industrial' | 'vault';

export interface CoverTierSpec {
  readonly tier: CoverTier;
  readonly hp: number;
  readonly shatterThreshold: number;
  readonly radius: number;
  readonly debrisCount: number;
  readonly paintDrop: PaintId | null;
  readonly lootTable: CoverLootTable;
}

export const COVER_TIER_SPECS: Readonly<Record<CoverTier, CoverTierSpec>> = Object.freeze({
  wood_crate: Object.freeze({
    tier: 'wood_crate',
    hp: 60,
    shatterThreshold: 15,
    radius: 0.55,
    debrisCount: 6,
    paintDrop: Paint.OCHRE,
    lootTable: 'crate',
  }),
  industrial_crate: Object.freeze({
    tier: 'industrial_crate',
    hp: 100,
    shatterThreshold: 25,
    radius: 0.6,
    debrisCount: 8,
    paintDrop: Paint.FOAM,
    lootTable: 'industrial',
  }),
  reinforced_crate: Object.freeze({
    tier: 'reinforced_crate',
    hp: 160,
    shatterThreshold: 40,
    radius: 0.65,
    debrisCount: 10,
    paintDrop: Paint.FOAM,
    lootTable: 'industrial',
  }),
  slag_barrier: Object.freeze({
    tier: 'slag_barrier',
    hp: 240,
    shatterThreshold: 60,
    radius: 0.75,
    debrisCount: 12,
    paintDrop: Paint.AMBER,
    lootTable: 'vault',
  }),
  vault_bulkhead: Object.freeze({
    tier: 'vault_bulkhead',
    hp: 320,
    shatterThreshold: 80,
    radius: 0.8,
    debrisCount: 14,
    paintDrop: Paint.WHITE,
    lootTable: 'vault',
  }),
});

export const HAZARD_TUNING = Object.freeze({
  slag: Object.freeze({
    hp: 40,
    radius: 0.45,
    blastRadius: 3.5,
    damage: 55,
    burnBuildup: 65,
    ignitionThreshold: 50,
    chainIgnitionBuildup: 60,
    chainFuseSteps: 1,
    paint: Paint.AMBER,
  }),
  coolant: Object.freeze({
    conduitHp: 30,
    conduitRadius: 0.4,
    poolRadius: 2.8,
    poolDurationSteps: 360,
    speedMult: 0.6,
    coldBuildupPerStep: 1.5,
    freezeThreshold: 100,
    freezeDurationSteps: 90,
    paint: Paint.CYAN,
  }),
  vent: Object.freeze({
    intervalSteps: 180,
    activeSteps: 45,
    range: 5.5,
    halfWidth: 0.65,
    stagger: 35,
    knockback: 1.2,
    damage: 6,
    obscureRadius: 2.5,
  }),
  arcPylon: Object.freeze({
    beamWidth: 0.35,
    shockBuildup: 100,
    damage: 22,
    chainRange: 4.5,
    maxChains: 2,
    chainDamageFalloff: 0.7,
    chainShockFalloff: 0.6,
    rearmSteps: 120,
  }),
  ailments: Object.freeze({
    threshold: 100,
    decayPerStep: 0.25,
    burnDurationSteps: 240,
    burnTickInterval: 30,
    burnDotPerTick: 2.5,
    shockDurationSteps: 240,
    staggerDurationSteps: 45,
  }),
  penetration: Object.freeze({
    minAttenuation: 0.1,
    defaultMaxCarryRatio: 0.75,
  }),
});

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

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

function normalizeDir(dx: number, dz: number): { x: number; z: number } {
  const len = Math.hypot(dx, dz);
  if (len <= 1e-8) return { x: 0, z: 1 };
  return { x: dx / len, z: dz / len };
}

/** Ray-vs-circle intersection distance t >= 0, or null when no intersection. */
export function rayCircleIntersect(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  r: number,
): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = fx * dx + fz * dz;
  const c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return Math.max(t, 0);
}

/** Ray-vs-AABB intersection distance t >= 0, or null when no intersection. */
export function rayAabbIntersect(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): number | null {
  let tmin = 0;
  let tmax = Number.POSITIVE_INFINITY;

  if (Math.abs(dx) <= 1e-9) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) <= 1e-9) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

/** Squared distance from point (px, pz) to segment (ax, az)-(bx, bz). */
export function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-12) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  const dx = px - projX;
  const dz = pz - projZ;
  return dx * dx + dz * dz;
}

function orient2d(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function onSegment(ax: number, az: number, bx: number, bz: number, px: number, pz: number): boolean {
  return (
    px >= Math.min(ax, bx) - 1e-9 &&
    px <= Math.max(ax, bx) + 1e-9 &&
    pz >= Math.min(az, bz) - 1e-9 &&
    pz <= Math.max(az, bz) + 1e-9
  );
}

/** True when 2D segments AB and CD intersect (including endpoints and collinear overlap). */
export function segmentsIntersect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): boolean {
  const o1 = orient2d(ax, az, bx, bz, cx, cz);
  const o2 = orient2d(ax, az, bx, bz, dx, dz);
  const o3 = orient2d(cx, cz, dx, dz, ax, az);
  const o4 = orient2d(cx, cz, dx, dz, bx, bz);

  if (
    ((o1 > 1e-9 && o2 < -1e-9) || (o1 < -1e-9 && o2 > 1e-9)) &&
    ((o3 > 1e-9 && o4 < -1e-9) || (o3 < -1e-9 && o4 > 1e-9))
  ) {
    return true;
  }
  if (Math.abs(o1) <= 1e-9 && onSegment(ax, az, bx, bz, cx, cz)) return true;
  if (Math.abs(o2) <= 1e-9 && onSegment(ax, az, bx, bz, dx, dz)) return true;
  if (Math.abs(o3) <= 1e-9 && onSegment(cx, cz, dx, dz, ax, az)) return true;
  if (Math.abs(o4) <= 1e-9 && onSegment(cx, cz, dx, dz, bx, bz)) return true;
  return false;
}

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
    detonated: false,
    blastRadius: opts.blastRadius ?? HAZARD_TUNING.slag.blastRadius,
    damage: opts.damage ?? r4(HAZARD_TUNING.slag.damage * scale.damageMult),
    burnBuildup: opts.burnBuildup ?? r4(HAZARD_TUNING.slag.burnBuildup * scale.buildupMult),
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
      opts.coldBuildupPerStep ?? r4(HAZARD_TUNING.coolant.coldBuildupPerStep * scale.buildupMult),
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
    damage: opts.damage ?? r4(HAZARD_TUNING.vent.damage * scale.damageMult),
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
    shockBuildup: opts.shockBuildup ?? r4(HAZARD_TUNING.arcPylon.shockBuildup * scale.buildupMult),
    damage: opts.damage ?? r4(HAZARD_TUNING.arcPylon.damage * scale.damageMult),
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

/** True when a circle at (x, z) with radius `r` overlaps any wall box or intact solid destructible cover. */
export function circleCollidesWithCoverOrWall(state: TrapSimState, x: number, z: number, r: number): boolean {
  for (const w of state.walls) {
    const cx = clamp(x, w.minX, w.maxX);
    const cz = clamp(z, w.minZ, w.maxZ);
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < r * r - 1e-9) return true;
  }
  for (const cover of state.covers) {
    if (!cover.solid || cover.integrity === 'destroyed') continue;
    const dx = x - cover.x;
    const dz = z - cover.z;
    const sumR = r + cover.radius;
    if (dx * dx + dz * dz < sumR * sumR - 1e-9) return true;
  }
  return false;
}

/**
 * Moves a unit by `(dx, dz)` while respecting wall and solid cover collisions.
 * Leaves `prevX/prevZ` intact until the next fixed step so tripwires detect fast crossings.
 */
export function moveTrapUnit(state: TrapSimState, unitId: string, dx: number, dz: number): boolean {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit?.alive) return false;
  const nx = unit.x + dx * unit.speedMult;
  const nz = unit.z + dz * unit.speedMult;
  if (!circleCollidesWithCoverOrWall(state, nx, nz, unit.radius)) {
    unit.x = nx;
    unit.z = nz;
    return true;
  }
  // Axis-separated slide fallback
  let moved = false;
  if (!circleCollidesWithCoverOrWall(state, nx, unit.z, unit.radius)) {
    unit.x = nx;
    moved = true;
  }
  if (!circleCollidesWithCoverOrWall(state, unit.x, nz, unit.radius)) {
    unit.z = nz;
    moved = true;
  }
  return moved;
}

/** Computes unobstructed ray distance in `[0, maxRange]` against walls and LoS-blocking cover. */
export function computeRayDistance(
  state: TrapSimState,
  ox: number,
  oz: number,
  dirX: number,
  dirZ: number,
  maxRange: number,
): number {
  const dir = normalizeDir(dirX, dirZ);
  let best = maxRange;

  for (const w of state.walls) {
    const t = rayAabbIntersect(ox, oz, dir.x, dir.z, w.minX, w.minZ, w.maxX, w.maxZ);
    if (t !== null && t < best) best = t;
  }

  for (const cover of state.covers) {
    if (!cover.blocksLos || cover.integrity === 'destroyed') continue;
    const t = rayCircleIntersect(ox, oz, dir.x, dir.z, cover.x, cover.z, cover.radius);
    if (t !== null && t < best) best = t;
  }

  return best;
}

/** True when the segment `(ax, az) -> (bx, bz)` is unobstructed by walls and intact LoS-blocking cover. */
export function hasLineOfSight(state: TrapSimState, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1e-8) return true;
  const clearDist = computeRayDistance(state, ax, az, dx / dist, dz / dist, dist);
  return clearDist >= dist - 1e-4;
}

/** True when a world coordinate is obscured by an active pressure vent steam plume. */
export function isPointObscuredBySteam(state: TrapSimState, x: number, z: number): boolean {
  for (const vent of state.pressureVents) {
    if (!vent.active || !vent.enabled) continue;
    const effectiveRange = computeRayDistance(state, vent.x, vent.z, vent.dirX, vent.dirZ, vent.range);
    const vx = x - vent.x;
    const vz = z - vent.z;
    const along = vx * vent.dirX + vz * vent.dirZ;
    if (along < 0 || along > effectiveRange) continue;
    const perp = Math.abs(vx * -vent.dirZ + vz * vent.dirX);
    if (perp <= Math.max(vent.halfWidth, vent.obscureRadius * 0.5)) {
      return true;
    }
  }
  return false;
}

function applyUnitDamage(
  state: TrapSimState,
  unit: TrapUnit,
  amount: number,
  sourceType: 'slag' | 'vent' | 'arc' | 'projectile',
  sourceId: string,
): void {
  if (!unit.alive || amount <= 0) return;
  const dealt = r4(amount);
  unit.hp = Math.max(0, r4(unit.hp - dealt));
  const killed = unit.hp <= 0;
  if (killed) {
    unit.alive = false;
  }
  state.events.push({
    type: 'unitDamaged',
    unitId: unit.id,
    sourceType,
    sourceId,
    amount: dealt,
    hpRemaining: unit.hp,
    killed,
  });
}

function applyUnitBurnBuildup(state: TrapSimState, unit: TrapUnit, amount: number, sourceId: string): void {
  if (!unit.alive || amount <= 0) return;
  unit.burnBuildup = r4(unit.burnBuildup + amount);
  let triggered = false;
  if (unit.burnBuildup >= HAZARD_TUNING.ailments.threshold) {
    unit.burnBuildup = r4(unit.burnBuildup - HAZARD_TUNING.ailments.threshold);
    unit.burnActive = true;
    unit.burnSteps = HAZARD_TUNING.ailments.burnDurationSteps;
    unit.burnTickTimer = HAZARD_TUNING.ailments.burnTickInterval;
    triggered = true;
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'burn',
    buildup: unit.burnBuildup,
    triggered,
    sourceId,
  });
}

function applyUnitShockBuildup(state: TrapSimState, unit: TrapUnit, amount: number, sourceId: string): void {
  if (!unit.alive || amount <= 0) return;
  unit.shockBuildup = r4(unit.shockBuildup + amount);
  let triggered = false;
  if (unit.shockBuildup >= HAZARD_TUNING.ailments.threshold) {
    unit.shockBuildup = r4(unit.shockBuildup - HAZARD_TUNING.ailments.threshold);
    unit.shockActive = true;
    unit.shockSteps = HAZARD_TUNING.ailments.shockDurationSteps;
    triggered = true;
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'shock',
    buildup: unit.shockBuildup,
    triggered,
    sourceId,
  });
}

function applyUnitColdBuildup(state: TrapSimState, unit: TrapUnit, amount: number, sourceId: string): void {
  if (!unit.alive || amount <= 0) return;
  unit.coldBuildup = r4(unit.coldBuildup + amount);
  let triggered = false;
  if (unit.coldBuildup >= HAZARD_TUNING.coolant.freezeThreshold) {
    unit.coldBuildup = r4(unit.coldBuildup - HAZARD_TUNING.coolant.freezeThreshold);
    unit.frozen = true;
    unit.frozenSteps = HAZARD_TUNING.coolant.freezeDurationSteps;
    unit.speedMult = 0;
    triggered = true;
    state.events.push({
      type: 'unitFrozen',
      unitId: unit.id,
      durationSteps: HAZARD_TUNING.coolant.freezeDurationSteps,
    });
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'cold',
    buildup: unit.coldBuildup,
    triggered,
    sourceId,
  });
}

function generateCoverDebris(seed: number, cover: DestructibleCover): DebrisPiece[] {
  const rng = createRng(deriveSeed(seed, `debris:${cover.id}`));
  const pieces: DebrisPiece[] = [];
  for (let i = 0; i < cover.debrisCount; i++) {
    const angle = (Math.PI * 2 * i) / cover.debrisCount + rng.range(-0.25, 0.25);
    const speed = rng.range(2.4, 6.2);
    pieces.push({
      index: i,
      vx: r4(Math.cos(angle) * speed),
      vy: r4(rng.range(2.0, 5.5)),
      vz: r4(Math.sin(angle) * speed),
      spin: r4(rng.range(-8, 8)),
      scale: r4(rng.range(0.25, 0.65)),
    });
  }
  return pieces;
}

function rollCoverLoot(seed: number, cover: DestructibleCover): TrapLootEntry[] {
  if (cover.lootTable === 'none') return [];
  const rng = createRng(deriveSeed(seed, `loot:${cover.id}`));
  const mult = SECTOR_HAZARD_SCALES[cover.sector].hpMult;
  const drops: TrapLootEntry[] = [];

  if (cover.lootTable === 'crate') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(4, 10) * mult) });
  } else if (cover.lootTable === 'industrial') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(8, 18) * mult) });
    if (rng.chance(0.35)) {
      drops.push({ what: 'tape', amount: 1 });
    }
  } else if (cover.lootTable === 'vault') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(16, 32) * mult) });
    if (rng.chance(0.5)) {
      drops.push({ what: 'tape', amount: rng.int(1, 2) });
    }
    if (rng.chance(0.25)) {
      drops.push({ what: 'stim', amount: 1 });
    }
  }
  return drops;
}

export interface DamageCoverResult {
  readonly destroyed: boolean;
  readonly shatteredNow: boolean;
  readonly hpBefore: number;
  readonly hpAfter: number;
}

/** Applies damage to a destructible cover object, handling shatter thresholds and destruction drops. */
export function damageCover(state: TrapSimState, coverId: string, amount: number): DamageCoverResult {
  const cover = state.covers.find((c) => c.id === coverId);
  if (!cover || cover.integrity === 'destroyed' || amount <= 0) {
    return {
      destroyed: cover?.integrity === 'destroyed',
      shatteredNow: false,
      hpBefore: cover?.hp ?? 0,
      hpAfter: cover?.hp ?? 0,
    };
  }

  const hpBefore = cover.hp;
  const wasShattered = cover.integrity === 'shattered';
  cover.hp = Math.max(0, r4(cover.hp - amount));
  const hpAfter = cover.hp;

  let shatteredNow = false;
  let destroyed = false;

  if (hpAfter <= 0) {
    cover.integrity = 'destroyed';
    cover.solid = false;
    cover.blocksLos = false;
    cover.blocksProjectiles = false;
    destroyed = true;
  } else if (hpAfter <= cover.shatterThreshold) {
    cover.integrity = 'shattered';
    shatteredNow = !wasShattered;
  } else {
    cover.integrity = 'damaged';
  }

  state.events.push({
    type: 'coverDamaged',
    coverId: cover.id,
    damage: r4(amount),
    hpRemaining: hpAfter,
    maxHp: cover.maxHp,
    integrity: cover.integrity,
  });

  if (shatteredNow) {
    state.events.push({
      type: 'coverShattered',
      coverId: cover.id,
      x: cover.x,
      z: cover.z,
      hpRemaining: hpAfter,
      shatterThreshold: cover.shatterThreshold,
    });
  }

  if (destroyed) {
    state.events.push({
      type: 'coverDestroyed',
      coverId: cover.id,
      tier: cover.tier,
      x: cover.x,
      z: cover.z,
    });

    const pieces = generateCoverDebris(state.seed, cover);
    state.events.push({
      type: 'debrisDispersed',
      coverId: cover.id,
      x: cover.x,
      z: cover.z,
      pieces,
    });

    if (cover.paintDrop !== null && cover.paintDrop !== Paint.NONE) {
      state.events.push({
        type: 'paintDrop',
        sourceId: cover.id,
        x: cover.x,
        z: cover.z,
        radius: r4(cover.radius * 2.2),
        paint: cover.paintDrop,
      });
    }

    const drops = rollCoverLoot(state.seed, cover);
    if (drops.length > 0) {
      state.events.push({
        type: 'lootDrop',
        sourceId: cover.id,
        x: cover.x,
        z: cover.z,
        drops,
      });
    }
  }

  return { destroyed, shatteredNow, hpBefore, hpAfter };
}

/** Detonates a slag canister immediately, damaging units & cover and igniting neighboring canisters for the next step. */
export function detonateSlagCanister(state: TrapSimState, canister: SlagCanister): void {
  if (canister.detonated) return;
  canister.detonated = true;
  canister.hp = 0;
  canister.fuseSteps = -1;

  const affectedUnitIds: string[] = [];
  const chainedCanisterIds: string[] = [];

  for (const unit of state.units) {
    if (!unit.alive) continue;
    const dist = Math.hypot(unit.x - canister.x, unit.z - canister.z);
    if (dist > canister.blastRadius + unit.radius) continue;
    affectedUnitIds.push(unit.id);
    applyUnitDamage(state, unit, canister.damage, 'slag', canister.id);
    applyUnitBurnBuildup(state, unit, canister.burnBuildup, canister.id);
  }

  for (const cover of state.covers) {
    if (cover.integrity === 'destroyed') continue;
    const dist = Math.hypot(cover.x - canister.x, cover.z - canister.z);
    if (dist <= canister.blastRadius + cover.radius) {
      damageCover(state, cover.id, canister.damage);
    }
  }

  for (const conduit of state.coolantConduits) {
    if (conduit.ruptured) continue;
    const dist = Math.hypot(conduit.x - canister.x, conduit.z - canister.z);
    if (dist <= canister.blastRadius + conduit.radius) {
      damageCoolantConduit(state, conduit.id, canister.damage);
    }
  }

  for (const other of state.slagCanisters) {
    if (other.id === canister.id || other.detonated) continue;
    const dist = Math.hypot(other.x - canister.x, other.z - canister.z);
    if (dist > canister.blastRadius + other.radius) continue;

    other.ignitionBuildup = r4(other.ignitionBuildup + HAZARD_TUNING.slag.chainIgnitionBuildup);
    if (other.ignitionBuildup >= other.ignitionThreshold && other.fuseSteps < 0) {
      other.fuseSteps = HAZARD_TUNING.slag.chainFuseSteps;
      chainedCanisterIds.push(other.id);
      state.events.push({
        type: 'slagIgnited',
        canisterId: other.id,
        x: other.x,
        z: other.z,
        fuseSteps: other.fuseSteps,
      });
    }
  }

  state.events.push({
    type: 'slagDetonated',
    canisterId: canister.id,
    x: canister.x,
    z: canister.z,
    radius: canister.blastRadius,
    damage: canister.damage,
    affectedUnitIds,
    chainedCanisterIds,
  });

  state.events.push({
    type: 'paintDrop',
    sourceId: canister.id,
    x: canister.x,
    z: canister.z,
    radius: canister.blastRadius,
    paint: HAZARD_TUNING.slag.paint,
  });
}

/** Applies weapon/hazard damage to an explosive slag canister; detonates immediately when HP reaches zero. */
export function damageSlagCanister(state: TrapSimState, canisterId: string, amount: number): boolean {
  const canister = state.slagCanisters.find((c) => c.id === canisterId);
  if (!canister || canister.detonated || amount <= 0) return false;
  canister.hp = Math.max(0, r4(canister.hp - amount));
  if (canister.hp <= 0) {
    detonateSlagCanister(state, canister);
    return true;
  }
  return false;
}

/** Applies weapon/hazard damage to a coolant conduit; ruptures into a freezing coolant pool when breached. */
export function damageCoolantConduit(
  state: TrapSimState,
  conduitId: string,
  amount: number,
): CoolantPool | null {
  const conduit = state.coolantConduits.find((c) => c.id === conduitId);
  if (!conduit || conduit.ruptured || amount <= 0) return null;
  conduit.hp = Math.max(0, r4(conduit.hp - amount));
  if (conduit.hp > 0) return null;

  conduit.ruptured = true;
  const pool = addCoolantPool(state, {
    sourceId: conduit.id,
    x: conduit.x,
    z: conduit.z,
    radius: conduit.poolRadius,
    durationSteps: conduit.poolDurationSteps,
    speedMult: conduit.speedMult,
    coldBuildupPerStep: conduit.coldBuildupPerStep,
  });

  state.events.push({
    type: 'coolantRuptured',
    conduitId: conduit.id,
    poolId: pool.id,
    x: conduit.x,
    z: conduit.z,
    radius: pool.radius,
    durationSteps: pool.totalSteps,
  });

  state.events.push({
    type: 'paintDrop',
    sourceId: conduit.id,
    x: conduit.x,
    z: conduit.z,
    radius: pool.radius,
    paint: HAZARD_TUNING.coolant.paint,
  });

  return pool;
}

export interface ProjectileShotInput {
  readonly id: string;
  readonly originX: number;
  readonly originZ: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly maxRange: number;
  readonly damage: number;
  readonly radius?: number;
  /** High-caliber penetration factor (> 0 enables carrying remaining damage through destroyed cover). */
  readonly penetration?: number;
  /** Maximum fraction of original shot damage allowed to carry through cover (clamped attenuation). */
  readonly maxCarryRatio?: number;
  readonly ignoreUnitId?: string;
}

export interface ProjectileShotResult {
  readonly hitIds: string[];
  readonly penetratedCoverIds: string[];
  readonly carriedDamage: number;
  readonly stoppedByWall: boolean;
}

interface RayHitCandidate {
  readonly t: number;
  readonly kind: 'unit' | 'cover' | 'slag' | 'conduit';
  readonly id: string;
}

/**
 * Resolves a deterministic projectile ray against walls, destructible cover (with high-caliber
 * penetration carry-through and clamped attenuation), hazards, and units.
 */
export function resolveProjectileShot(state: TrapSimState, shot: ProjectileShotInput): ProjectileShotResult {
  const dir = normalizeDir(shot.dirX, shot.dirZ);
  const projRadius = shot.radius ?? 0.15;
  const penetration = Math.max(0, shot.penetration ?? 0);
  const maxCarryRatio = clamp(
    shot.maxCarryRatio ?? HAZARD_TUNING.penetration.defaultMaxCarryRatio,
    HAZARD_TUNING.penetration.minAttenuation,
    1,
  );

  let wallRange = shot.maxRange;
  let stoppedByWall = false;
  for (const w of state.walls) {
    const t = rayAabbIntersect(shot.originX, shot.originZ, dir.x, dir.z, w.minX, w.minZ, w.maxX, w.maxZ);
    if (t !== null && t < wallRange) {
      wallRange = t;
      stoppedByWall = true;
    }
  }

  const candidates: RayHitCandidate[] = [];
  for (const u of state.units) {
    if (!u.alive || u.id === shot.ignoreUnitId) continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, u.x, u.z, u.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'unit', id: u.id });
    }
  }
  for (const c of state.covers) {
    if (!c.blocksProjectiles || c.integrity === 'destroyed') continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, c.x, c.z, c.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'cover', id: c.id });
    }
  }
  for (const s of state.slagCanisters) {
    if (s.detonated) continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, s.x, s.z, s.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'slag', id: s.id });
    }
  }
  for (const cc of state.coolantConduits) {
    if (cc.ruptured) continue;
    const t = rayCircleIntersect(
      shot.originX,
      shot.originZ,
      dir.x,
      dir.z,
      cc.x,
      cc.z,
      cc.radius + projRadius,
    );
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'conduit', id: cc.id });
    }
  }

  candidates.sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));

  let remainingDamage = shot.damage;
  let lastCarriedDamage = 0;
  const hitIds: string[] = [];
  const penetratedCoverIds: string[] = [];
  let activePenetrationEvent: {
    coverId: string;
    initialDamage: number;
    carriedDamage: number;
    attenuation: number;
    hitUnitIds: string[];
  } | null = null;

  for (const cand of candidates) {
    if (remainingDamage <= 0) break;

    if (cand.kind === 'slag') {
      hitIds.push(cand.id);
      damageSlagCanister(state, cand.id, remainingDamage);
      break;
    }

    if (cand.kind === 'conduit') {
      hitIds.push(cand.id);
      damageCoolantConduit(state, cand.id, remainingDamage);
      break;
    }

    if (cand.kind === 'unit') {
      const unit = state.units.find((u) => u.id === cand.id);
      if (!unit?.alive) continue;
      hitIds.push(unit.id);
      applyUnitDamage(state, unit, remainingDamage, 'projectile', shot.id);
      if (activePenetrationEvent) {
        activePenetrationEvent.hitUnitIds.push(unit.id);
      }
      break;
    }

    if (cand.kind === 'cover') {
      const cover = state.covers.find((c) => c.id === cand.id);
      if (!cover?.blocksProjectiles || cover.integrity === 'destroyed') continue;

      hitIds.push(cover.id);
      const initialDamage = remainingDamage;
      const res = damageCover(state, cover.id, initialDamage);

      const canCarryThrough = penetration > 0 && (res.destroyed || cover.integrity === 'shattered');
      if (!canCarryThrough) {
        remainingDamage = 0;
        break;
      }

      const unblockedExcess = Math.max(0, initialDamage - res.hpBefore);
      if (unblockedExcess <= 0) {
        remainingDamage = 0;
        break;
      }

      const attenuation = clamp(penetration, HAZARD_TUNING.penetration.minAttenuation, maxCarryRatio);
      const carried = r4(clamp(unblockedExcess * attenuation, 0, shot.damage * maxCarryRatio));
      if (carried <= 0) {
        remainingDamage = 0;
        break;
      }

      remainingDamage = carried;
      lastCarriedDamage = carried;
      penetratedCoverIds.push(cover.id);
      activePenetrationEvent = {
        coverId: cover.id,
        initialDamage: r4(initialDamage),
        carriedDamage: carried,
        attenuation: r4(attenuation),
        hitUnitIds: [],
      };
      state.events.push({
        type: 'projectilePenetrated',
        projectileId: shot.id,
        coverId: activePenetrationEvent.coverId,
        initialDamage: activePenetrationEvent.initialDamage,
        carriedDamage: activePenetrationEvent.carriedDamage,
        attenuation: activePenetrationEvent.attenuation,
        hitUnitIds: activePenetrationEvent.hitUnitIds,
      });
    }
  }

  return {
    hitIds,
    penetratedCoverIds,
    carriedDamage: lastCarriedDamage,
    stoppedByWall: stoppedByWall && hitIds.length === 0,
  };
}

function stepSlagFuses(state: TrapSimState): void {
  const due: SlagCanister[] = [];
  for (const canister of state.slagCanisters) {
    if (canister.detonated) continue;
    if (canister.fuseSteps > 0) {
      canister.fuseSteps -= 1;
      if (canister.fuseSteps === 0) {
        due.push(canister);
      }
    } else if (canister.fuseSteps === 0) {
      due.push(canister);
    }
  }
  for (const canister of due) {
    detonateSlagCanister(state, canister);
  }
}

function stepCoolantPools(state: TrapSimState): void {
  for (const pool of state.coolantPools) {
    if (pool.expired) continue;

    for (const unit of state.units) {
      if (!unit.alive) continue;
      const dist = Math.hypot(unit.x - pool.x, unit.z - pool.z);
      if (dist <= pool.radius) {
        if (!unit.frozen) {
          unit.speedMult = Math.min(unit.speedMult, pool.speedMult);
          applyUnitColdBuildup(state, unit, pool.coldBuildupPerStep, pool.id);
        }
        state.events.push({
          type: 'coolantSlowApplied',
          poolId: pool.id,
          unitId: unit.id,
          speedMult: unit.speedMult,
          coldBuildup: unit.coldBuildup,
        });
      }
    }

    pool.remainingSteps -= 1;
    if (pool.remainingSteps <= 0) {
      pool.remainingSteps = 0;
      pool.expired = true;
      state.events.push({
        type: 'coolantPoolExpired',
        poolId: pool.id,
        x: pool.x,
        z: pool.z,
      });
    }
  }
}

function applyKnockback(state: TrapSimState, unit: TrapUnit, kx: number, kz: number): void {
  const steps = 4;
  const sx = kx / steps;
  const sz = kz / steps;
  for (let i = 0; i < steps; i++) {
    const nx = unit.x + sx;
    const nz = unit.z + sz;
    if (!circleCollidesWithCoverOrWall(state, nx, nz, unit.radius)) {
      unit.x = nx;
      unit.z = nz;
    } else {
      break;
    }
  }
}

function stepPressureVents(state: TrapSimState): void {
  for (const vent of state.pressureVents) {
    if (!vent.enabled) continue;
    vent.elapsedSteps += 1;
    const cyclePos = (vent.elapsedSteps + vent.phaseSteps) % vent.intervalSteps;
    const effectiveRange = computeRayDistance(state, vent.x, vent.z, vent.dirX, vent.dirZ, vent.range);

    if (cyclePos === 0) {
      const wasActive = vent.active;
      vent.active = true;
      vent.activeRemainingSteps = vent.activeSteps;
      vent.hitUnitIdsThisBurst.length = 0;
      if (!wasActive) {
        state.events.push({
          type: 'pressureVentStart',
          ventId: vent.id,
          x: vent.x,
          z: vent.z,
          dirX: vent.dirX,
          dirZ: vent.dirZ,
          range: vent.range,
          effectiveRange: r4(effectiveRange),
        });
      }
    } else if (vent.active && vent.activeRemainingSteps <= 0) {
      vent.active = false;
      vent.hitUnitIdsThisBurst.length = 0;
      state.events.push({
        type: 'pressureVentEnd',
        ventId: vent.id,
        x: vent.x,
        z: vent.z,
      });
    }

    if (!vent.active) continue;
    vent.activeRemainingSteps = Math.max(0, vent.activeRemainingSteps - 1);

    for (const unit of state.units) {
      if (!unit.alive) continue;
      const vx = unit.x - vent.x;
      const vz = unit.z - vent.z;
      const along = vx * vent.dirX + vz * vent.dirZ;
      if (along < -unit.radius || along > effectiveRange + unit.radius) continue;
      const perp = Math.abs(vx * -vent.dirZ + vz * vent.dirX);
      if (perp > vent.halfWidth + unit.radius) continue;

      unit.obscured = true;
      if (vent.hitUnitIdsThisBurst.includes(unit.id)) continue;
      vent.hitUnitIdsThisBurst.push(unit.id);

      unit.stagger = r4(unit.stagger + vent.stagger);
      if (unit.stagger >= HAZARD_TUNING.ailments.threshold) {
        unit.stagger = r4(unit.stagger - HAZARD_TUNING.ailments.threshold);
        unit.staggered = true;
        unit.staggerSteps = HAZARD_TUNING.ailments.staggerDurationSteps;
      }

      const kx = r4(vent.dirX * vent.knockback);
      const kz = r4(vent.dirZ * vent.knockback);
      applyKnockback(state, unit, kx, kz);
      if (vent.damage > 0) {
        applyUnitDamage(state, unit, vent.damage, 'vent', vent.id);
      }

      state.events.push({
        type: 'pressureVentHit',
        ventId: vent.id,
        unitId: unit.id,
        stagger: vent.stagger,
        knockbackX: kx,
        knockbackZ: kz,
        damage: vent.damage,
      });
    }
  }
}

function unitCrossedBeam(unit: TrapUnit, pylon: ArcPylon): boolean {
  if (segmentsIntersect(unit.prevX, unit.prevZ, unit.x, unit.z, pylon.ax, pylon.az, pylon.bx, pylon.bz)) {
    return true;
  }
  const threshold = pylon.beamWidth + unit.radius;
  return (
    pointToSegmentDistSq(unit.x, unit.z, pylon.ax, pylon.az, pylon.bx, pylon.bz) <= threshold * threshold
  );
}

function stepArcPylons(state: TrapSimState): void {
  for (const pylon of state.arcPylons) {
    if (!pylon.enabled) continue;

    if (!pylon.armed) {
      if (pylon.cooldownSteps > 0) {
        pylon.cooldownSteps -= 1;
      }
      if (pylon.cooldownSteps <= 0) {
        pylon.cooldownSteps = 0;
        pylon.armed = true;
        state.events.push({ type: 'arcPylonRearmed', pylonId: pylon.id });
      }
      continue;
    }

    const triggerUnit = state.units.find((u) => u.alive && unitCrossedBeam(u, pylon));
    if (!triggerUnit) continue;

    pylon.armed = false;
    pylon.cooldownSteps = pylon.rearmSteps;

    applyUnitShockBuildup(state, triggerUnit, pylon.shockBuildup, pylon.id);
    applyUnitDamage(state, triggerUnit, pylon.damage, 'arc', pylon.id);

    const chainedSet = new Set<string>([triggerUnit.id]);
    const chainTargets: ArcChainTarget[] = [];
    let currentSource = triggerUnit;
    let chainDmg = pylon.damage;
    let chainShock = pylon.shockBuildup;

    for (let hop = 0; hop < pylon.maxChains; hop++) {
      chainDmg = r4(chainDmg * pylon.chainDamageFalloff);
      chainShock = r4(chainShock * pylon.chainShockFalloff);

      let nearest: TrapUnit | null = null;
      let nearestDist = pylon.chainRange + 1e-9;

      for (const candidate of state.units) {
        if (!candidate.alive || chainedSet.has(candidate.id)) continue;
        const d = Math.hypot(candidate.x - currentSource.x, candidate.z - currentSource.z);
        if (d > nearestDist) continue;
        if (d < nearestDist - 1e-9 || (nearest && candidate.id.localeCompare(nearest.id) < 0)) {
          nearest = candidate;
          nearestDist = d;
        }
      }

      if (!nearest) break;

      chainedSet.add(nearest.id);
      applyUnitShockBuildup(state, nearest, chainShock, pylon.id);
      applyUnitDamage(state, nearest, chainDmg, 'arc', pylon.id);
      chainTargets.push({
        fromUnitId: currentSource.id,
        toUnitId: nearest.id,
        damage: chainDmg,
        shockBuildup: chainShock,
      });
      currentSource = nearest;
    }

    state.events.push({
      type: 'arcPylonTriggered',
      pylonId: pylon.id,
      triggerUnitId: triggerUnit.id,
      shockBuildup: pylon.shockBuildup,
      damage: pylon.damage,
      chainTargets,
    });
  }
}

function stepUnitStatusTimers(state: TrapSimState): void {
  for (const unit of state.units) {
    if (!unit.alive) {
      unit.prevX = unit.x;
      unit.prevZ = unit.z;
      continue;
    }

    if (unit.burnActive) {
      unit.burnSteps -= 1;
      unit.burnTickTimer -= 1;
      if (unit.burnTickTimer <= 0) {
        unit.burnTickTimer = HAZARD_TUNING.ailments.burnTickInterval;
        applyUnitDamage(state, unit, HAZARD_TUNING.ailments.burnDotPerTick, 'slag', 'burn_dot');
      }
      if (unit.burnSteps <= 0) {
        unit.burnActive = false;
        unit.burnSteps = 0;
      }
    }

    if (unit.frozen) {
      unit.frozenSteps -= 1;
      unit.speedMult = 0;
      if (unit.frozenSteps <= 0) {
        unit.frozen = false;
        unit.frozenSteps = 0;
      }
    }

    if (unit.shockActive) {
      unit.shockSteps -= 1;
      if (unit.shockSteps <= 0) {
        unit.shockActive = false;
        unit.shockSteps = 0;
      }
    }

    if (unit.staggered) {
      unit.staggerSteps -= 1;
      if (unit.staggerSteps <= 0) {
        unit.staggered = false;
        unit.staggerSteps = 0;
      }
    }

    unit.prevX = unit.x;
    unit.prevZ = unit.z;
  }
}

/**
 * Advances the environmental traps and destructible cover simulation by one fixed `1/60 s` step.
 * Clears `state.events` at the start of the step.
 */
export function stepTrapsAndDestructibles(state: TrapSimState): TrapSimEvent[] {
  state.events.length = 0;
  state.tick += 1;

  for (const unit of state.units) {
    unit.speedMult = unit.frozen ? 0 : 1;
    unit.obscured = false;
  }

  stepSlagFuses(state);
  stepCoolantPools(state);
  stepPressureVents(state);
  stepArcPylons(state);
  stepUnitStatusTimers(state);

  return state.events;
}

/** Advances the simulation by `count` fixed steps and returns all emitted events in order. */
export function stepManyTraps(state: TrapSimState, count: number): TrapSimEvent[] {
  const all: TrapSimEvent[] = [];
  for (let i = 0; i < count; i++) {
    const evs = stepTrapsAndDestructibles(state);
    all.push(...evs);
  }
  return all;
}

/* ---------- Sector 2+ live-step gating and per-world integration ---------- */

const SECTOR_1_HAZARD_EXCLUSIONS = new Set<string>(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);

const HUB_OR_NON_COMBAT_SCENES = new Set<string>([
  'hub',
  'reference',
  'projection_sanctuary',
  'hub_foundry',
  'hub_gallery',
  'hub_bleach',
  'hub_collapse',
]);

/**
 * Gates floor hazard traps & destructible hazards to Sector 2+ combat zones so hubs and Sector 1
 * (`corroded_noir`, `subdeck_media`, `cyanotype_vault`, `tenement`) stay crisp and readable.
 */
export function areFloorHazardsEnabledForScene(sceneId: string, tilesetId?: string | null): boolean {
  const normalizedScene = sceneId.trim().toLowerCase();
  const normalizedTileset = tilesetId ? tilesetId.trim().toLowerCase() : '';

  if (!normalizedScene) return false;
  if (HUB_OR_NON_COMBAT_SCENES.has(normalizedScene) || normalizedScene.startsWith('hub_')) {
    return false;
  }
  if (normalizedTileset) {
    if (HUB_OR_NON_COMBAT_SCENES.has(normalizedTileset) || normalizedTileset.startsWith('hub_')) {
      return false;
    }
    if (SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedTileset)) {
      return false;
    }
  }
  if (SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedScene)) {
    return false;
  }
  if (normalizedScene === 'tenement') {
    return normalizedTileset !== '' && !SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedTileset);
  }
  return true;
}

interface WorldFloorHazardsEntry {
  levelRef: Level;
  sceneId: string;
  tilesetId: string;
  trapState: TrapSimState;
}

const worldFloorHazards = new WeakMap<World, WorldFloorHazardsEntry>();

function resolveLevelTilesetId(sceneId: string, level: Level): string | null {
  if (level.tilesetId) return level.tilesetId;
  if (sceneId === 'tenement' || sceneId === 'foundry' || sceneId === 'stacks') {
    return sectorTileset(sceneId, level.seed, level.depth);
  }
  return null;
}

function resolveHazardSectorNumber(sceneId: string, depth: number): SectorNumber {
  if (sceneId === 'stacks') {
    const scaled = 2 + Math.floor(Math.max(0, depth - 1) / 3);
    return clamp(scaled, 2, 5) as SectorNumber;
  }
  return 2;
}

function isWalkableFloorCell(level: Level, x: number, z: number): boolean {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= level.w || cz >= level.h) return false;
  return level.tiles[cz * level.w + cx] === Tile.FLOOR;
}

const START_SAFE_RADIUS = 3.0;
const MAX_LEVEL_VENTS = 8;
const MAX_LEVEL_PYLONS = 6;
const MAX_LEVEL_SLAG = 6;
const MAX_LEVEL_COOLANT = 4;

function buildWorldFloorHazardsState(level: Level, sceneId: string, tilesetId: string): TrapSimState {
  const seed = deriveSeed(level.seed, `floor_hazards:${sceneId}:${tilesetId}`);
  const rng = createRng(seed);
  const sector = resolveHazardSectorNumber(sceneId, level.depth);
  const state = createTrapSimState({ seed, sector });

  const rooms = [...level.rooms].sort((a, b) => a.id - b.id);
  let ventSeq = 0;
  let pylonSeq = 0;
  let slagSeq = 0;
  let coolantSeq = 0;

  for (const room of rooms) {
    if (room.kind === 'start' || room.kind === 'vendor') continue;
    if (room.w < 3 || room.h < 3) continue;

    const cx = room.x + room.w * 0.5;
    const cz = room.y + room.h * 0.5;
    if (!isWalkableFloorCell(level, cx, cz)) continue;
    if (Math.hypot(cx - level.start.x, cz - level.start.z) < START_SAFE_RADIUS) continue;

    // Pressure vent along the longer room axis.
    if (ventSeq < MAX_LEVEL_VENTS) {
      const horizontal = room.w >= room.h;
      const vx = horizontal ? room.x + 1.0 : cx;
      const vz = horizontal ? cz : room.y + 1.0;
      const dirX = horizontal ? 1 : 0;
      const dirZ = horizontal ? 0 : 1;
      const span = Math.min(HAZARD_TUNING.vent.range, Math.max(2.5, (horizontal ? room.w : room.h) - 2));
      if (
        isWalkableFloorCell(level, vx, vz) &&
        Math.hypot(vx - level.start.x, vz - level.start.z) >= START_SAFE_RADIUS
      ) {
        addPressureVent(state, {
          id: `vent_${room.id}_${ventSeq++}`,
          x: r4(vx),
          z: r4(vz),
          dirX,
          dirZ,
          range: r4(span),
          phaseSteps: rng.int(0, HAZARD_TUNING.vent.intervalSteps - 1),
        });
      }
    }

    // Arc pylon tripwire spanning across the room interior.
    if (pylonSeq < MAX_LEVEL_PYLONS) {
      const verticalBeam = room.w >= room.h;
      const halfSpan = Math.min(2.0, Math.max(1.0, ((verticalBeam ? room.h : room.w) - 2) * 0.5));
      const ax = verticalBeam ? cx : cx - halfSpan;
      const az = verticalBeam ? cz - halfSpan : cz;
      const bx = verticalBeam ? cx : cx + halfSpan;
      const bz = verticalBeam ? cz + halfSpan : cz;
      if (
        isWalkableFloorCell(level, ax, az) &&
        isWalkableFloorCell(level, bx, bz) &&
        Math.hypot(cx - level.start.x, cz - level.start.z) >= START_SAFE_RADIUS
      ) {
        addArcPylon(state, {
          id: `pylon_${room.id}_${pylonSeq++}`,
          ax: r4(ax),
          az: r4(az),
          bx: r4(bx),
          bz: r4(bz),
        });
      }
    }

    // Explosive slag canister offset inside combat/elite/boss rooms.
    if (
      slagSeq < MAX_LEVEL_SLAG &&
      (room.kind === 'combat' || room.kind === 'elite' || room.kind === 'boss')
    ) {
      const sx = cx + (rng.next() < 0.5 ? -1.1 : 1.1);
      const sz = cz + (rng.next() < 0.5 ? -1.1 : 1.1);
      if (
        isWalkableFloorCell(level, sx, sz) &&
        Math.hypot(sx - level.start.x, sz - level.start.z) >= START_SAFE_RADIUS
      ) {
        addSlagCanister(state, {
          id: `slag_${room.id}_${slagSeq++}`,
          x: r4(sx),
          z: r4(sz),
          sector,
        });
      }
    }

    // Coolant conduit offset inside combat/corridor rooms.
    if (coolantSeq < MAX_LEVEL_COOLANT && (room.kind === 'combat' || room.kind === 'corridor')) {
      const kx = cx + (rng.next() < 0.5 ? -0.9 : 0.9);
      const kz = cz + (rng.next() < 0.5 ? 0.9 : -0.9);
      if (
        isWalkableFloorCell(level, kx, kz) &&
        Math.hypot(kx - level.start.x, kz - level.start.z) >= START_SAFE_RADIUS
      ) {
        addCoolantConduit(state, {
          id: `coolant_${room.id}_${coolantSeq++}`,
          x: r4(kx),
          z: r4(kz),
          sector,
        });
      }
    }
  }

  return state;
}

/**
 * Returns the live per-world floor hazards simulation state when active for the current Sector 2+
 * scene, or `null` when floor hazards are disabled (hubs, Sector 1 zones, or uninitialized).
 */
export function getWorldFloorHazardsState(sim: Sim, tilesetIdOverride?: string | null): TrapSimState | null {
  const r = run(sim.world);
  const tilesetId = tilesetIdOverride ?? resolveLevelTilesetId(r.scene, sim.level);
  if (!areFloorHazardsEnabledForScene(r.scene, tilesetId)) return null;
  const entry = worldFloorHazards.get(sim.world);
  if (!entry || entry.levelRef !== sim.level || entry.sceneId !== r.scene) return null;
  return entry.trapState;
}

function findHazardSourceOrigin(
  state: TrapSimState,
  sourceType: 'slag' | 'vent' | 'arc' | 'projectile',
  sourceId: string,
  fallbackX: number,
  fallbackZ: number,
): { x: number; z: number } {
  if (sourceType === 'vent') {
    const v = state.pressureVents.find((item) => item.id === sourceId);
    if (v) return { x: v.x, z: v.z };
  } else if (sourceType === 'arc') {
    const p = state.arcPylons.find((item) => item.id === sourceId);
    if (p) return { x: (p.ax + p.bx) * 0.5, z: (p.az + p.bz) * 0.5 };
  } else if (sourceType === 'slag') {
    const c = state.slagCanisters.find((item) => item.id === sourceId);
    if (c) return { x: c.x, z: c.z };
  }
  return { x: fallbackX, z: fallbackZ };
}

/**
 * Steps per-world deterministic floor hazards for Sector 2+ combat zones.
 * Zero-allocation no-op when `r.flow !== 'playing'` or `!areFloorHazardsEnabledForScene(...)`.
 */
export function stepFloorHazards(sim: Sim, _dt?: number, tilesetIdOverride?: string | null): void {
  const s = sim as SimInternal;
  const r = run(s.world);
  if (r.flow !== 'playing') return;

  const tilesetId = tilesetIdOverride ?? resolveLevelTilesetId(r.scene, s.level) ?? '';
  if (!areFloorHazardsEnabledForScene(r.scene, tilesetId)) return;

  let entry = worldFloorHazards.get(s.world);
  if (!entry || entry.levelRef !== s.level || entry.sceneId !== r.scene || entry.tilesetId !== tilesetId) {
    entry = {
      levelRef: s.level,
      sceneId: r.scene,
      tilesetId,
      trapState: buildWorldFloorHazardsState(s.level, r.scene, tilesetId),
    };
    worldFloorHazards.set(s.world, entry);
  }

  const state = entry.trapState;
  const pe = s.player;
  let playerUnit: TrapUnit | undefined;

  if (pe) {
    const pos = must(pe.get(Position));
    const h = must(pe.get(Health));
    const P = must(pe.get(Player));
    const body = must(pe.get(Body));
    const alive = P.state !== 'dead' && h.hp > 0;

    playerUnit = state.units.find((u) => u.id === 'player');
    if (!playerUnit) {
      playerUnit = addTrapUnit(state, {
        id: 'player',
        kind: 'player',
        x: pos.x,
        z: pos.z,
        radius: body.radius,
        hp: h.hp,
        maxHp: h.max,
      });
      playerUnit.alive = alive;
    } else {
      playerUnit.x = pos.x;
      playerUnit.z = pos.z;
      playerUnit.radius = body.radius;
      playerUnit.hp = h.hp;
      playerUnit.maxHp = h.max;
      playerUnit.alive = alive;
    }
  }

  const events = stepTrapsAndDestructibles(state);
  if (!pe || !playerUnit || events.length === 0) return;

  const isFoundryScene =
    (r.scene === 'foundry' || s.level.theme === 'foundry') && isFoundryGround('foundry', s.level.tilesetId);
  const act2Hazards = isFoundryScene ? s.act2Hazards : undefined;
  const act2DamagedThisStep = act2Hazards !== undefined && act2Hazards.lastDamageTaken > 0;
  const act2BurnActive =
    act2Hazards !== undefined &&
    (act2Hazards.lastBurnBuildup > 0 ||
      act2Hazards.overheated ||
      act2Hazards.activePoolKinds.includes('molten_sodium'));
  let inAct2EruptingVent = false;
  if (act2Hazards && act2Hazards.vents.length > 0) {
    const pos = must(pe.get(Position));
    for (const vent of act2Hazards.vents) {
      if (vent.phase === 'erupting' && evaluateSlagVentExposure(vent, pos.x, pos.z).inZone) {
        inAct2EruptingVent = true;
        break;
      }
    }
  }

  for (const ev of events) {
    if (ev.type === 'unitDamaged' && ev.unitId === 'player' && ev.sourceId !== 'burn_dot') {
      if (
        act2DamagedThisStep ||
        (ev.sourceType === 'vent' && inAct2EruptingVent) ||
        (ev.sourceType === 'slag' && act2BurnActive)
      ) {
        continue;
      }
      const pos = must(pe.get(Position));
      const src = findHazardSourceOrigin(state, ev.sourceType, ev.sourceId, pos.x, pos.z);
      hurtPlayer(s, ev.amount, src.x, src.z, 0, null, { tick: true });
    } else if (ev.type === 'pressureVentHit' && ev.unitId === 'player') {
      if (act2DamagedThisStep || inAct2EruptingVent) continue;
      const P = must(pe.get(Player));
      const h = must(pe.get(Health));
      if (P.state !== 'dead' && h.hp > 0 && P.iframes === 0) {
        const pos = must(pe.get(Position));
        const body = must(pe.get(Body));
        moveCircle(s.nav, pos, ev.knockbackX, ev.knockbackZ, body.radius);
        pe.set(Position, pos);
      }
    } else if (ev.type === 'ailmentBuildup' && ev.unitId === 'player') {
      if (ev.ailment === 'burn' || ev.ailment === 'shock') {
        const skipFoundryBurn = ev.ailment === 'burn' && act2BurnActive;
        if (!skipFoundryBurn) {
          const delta = ev.triggered ? HAZARD_TUNING.ailments.threshold + ev.buildup : ev.buildup;
          if (delta > 0) {
            applyAilmentBuildup(s, ev.ailment, delta, ev.sourceId);
          }
        }
        if (ev.ailment === 'burn') {
          playerUnit.burnBuildup = 0;
          playerUnit.burnActive = false;
          playerUnit.burnSteps = 0;
          playerUnit.burnTickTimer = 0;
        } else {
          playerUnit.shockBuildup = 0;
          playerUnit.shockActive = false;
          playerUnit.shockSteps = 0;
        }
      }
    }
  }
}
