/**
 * Live ECS Boss Choreography System (`src/sim/systems/bossChoreography.ts`).
 *
 * Bridges the pure 3-phase boss choreography sequencer (`src/sim/ai/bossChoreography.ts`)
 * with live Koota ECS entities (`E.kind === 'understudy'`) for all 3 Sector 1 Zone Bosses:
 *  - `corroded_noir`   -> THE RORSCHACH AUDITOR
 *  - `subdeck_media`   -> DECK-05 SOVEREIGN
 *  - `cyanotype_vault` -> PRUSSIAN ARCHITECT
 *
 * Implements:
 *  - Phase transitions at `66%` (Phase 1 -> 2) and `33%` (Phase 2 -> 3) HP thresholds.
 *  - `0.8 s` (`48` fixed ticks) invulnerable phase-shift pulse (`invulnTicks`) + radial
 *    `phaseShiftKnockback` shockwave impulse.
 *  - Walkable boss spawn placement `6–8 m` ahead of K-04.
 *
 * Pure headless simulation module: deterministic fixed-step TypeScript with no renderer, DOM, or wall-clock dependencies.
 */
import type { Entity, World } from 'koota';
import {
  BOSS_PHASE_THRESHOLDS,
  BOSS_STEP_SECONDS,
  type BossAttackInstance,
  type BossChoreographyState,
  type BossPatternId,
  type BossPhase,
  buildAttackSegments,
  createBossAttackInstance,
  createBossChoreography,
  isPointInBossAttack,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
  stepBossChoreography,
} from '../ai/bossChoreography';
import {
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_SPEC,
  type Act2BossPatternId,
  type Act2EnemyKind,
} from '../enemies/act2FoundryRoster';
import { TILESET_ECOLOGIES } from '../enemies/ecology';
import {
  isSector2ZoneId,
  resolveSector2BossInfo,
  SECTOR2_ZONE_BOSS_PROFILES,
  type Sector2ZoneId,
} from '../enemies/sector2Roster';
import { isSector3ZoneId, SECTOR3_ZONE_BOSS_PROFILES, type Sector3ZoneId } from '../enemies/sector3Roster';
import { hexToWorld } from '../hex';
import { lineOfSight, walkable } from '../nav';
import { Body, Clock, Enemy, Facing, Health, Position } from '../traits';
import { ENEMY, ENEMY_STATS } from '../tuning';
import { circleFree, moveCircle } from './collide';
import { emit, must, type SimInternal } from './internal';

export {
  BOSS_PHASE_THRESHOLDS,
  BOSS_STEP_SECONDS,
  type BossAttackInstance,
  type BossPatternId,
  type BossPhase,
  createBossAttackInstance,
  isPointInBossAttack,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
};

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
/** The entity's own id; the bits above it hold the world and would break determinism. */
const ENTITY_ID_MASK = 0xfffff;

/** `0.8 s` at 60 Hz fixed simulation rate. */
export const BOSS_PHASE_SHIFT_INVULN_TICKS = 48;
export const BOSS_PHASE_SHIFT_INVULN_SECONDS = BOSS_PHASE_SHIFT_INVULN_TICKS * BOSS_STEP_SECONDS;

/** Locked boss spawn placement range ahead of K-04 on walkable floor (metres). */
export const BOSS_SPAWN_AHEAD_MIN_M = 6;
export const BOSS_SPAWN_AHEAD_MAX_M = 8;

export const SECTOR1_ZONE_BOSS_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneBossId = (typeof SECTOR1_ZONE_BOSS_IDS)[number];

export interface Sector1ZoneBossSpec {
  readonly zoneId: Sector1ZoneBossId;
  readonly bossName: string;
  /** Model and death effect id, shared by the three bosses. */
  readonly archetype: 'ochre_sovereign';
  /** Id its audio events carry (sound sets in `src/engine/audio/sector1BossSounds.ts`). */
  readonly soundId: 'rorschach_auditor' | 'deck05_sovereign' | 'prussian_architect';
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly phasePatterns: Readonly<Record<BossPhase, readonly BossPatternId[]>>;
}

export const SECTOR1_ZONE_BOSS_SPECS: Readonly<Record<Sector1ZoneBossId, Sector1ZoneBossSpec>> = {
  corroded_noir: {
    zoneId: 'corroded_noir',
    bossName: TILESET_ECOLOGIES.corroded_noir?.boss.name ?? 'THE RORSCHACH AUDITOR',
    archetype: 'ochre_sovereign',
    soundId: 'rorschach_auditor',
    shockwaveRadiusMeters: 6.5,
    shockwaveKnockbackMeters: 3.8,
    ringAccentHex: 0xff2442,
    phasePatterns: {
      1: ['cleave_sweep', 'piercing_lance'],
      2: ['cleave_sweep', 'halo_charge', 'piercing_lance'],
      3: ['cleave_sweep', 'halo_charge', 'piercing_lance', 'ground_fissure'],
    },
  },
  subdeck_media: {
    zoneId: 'subdeck_media',
    bossName: TILESET_ECOLOGIES.subdeck_media?.boss.name ?? 'DECK-05 SOVEREIGN',
    archetype: 'ochre_sovereign',
    soundId: 'deck05_sovereign',
    shockwaveRadiusMeters: 6.8,
    shockwaveKnockbackMeters: 4.0,
    ringAccentHex: 0xffb347,
    phasePatterns: {
      1: ['halo_charge', 'piercing_lance'],
      2: ['halo_charge', 'piercing_lance', 'ground_fissure'],
      3: ['halo_charge', 'piercing_lance', 'ground_fissure', 'cleave_sweep'],
    },
  },
  cyanotype_vault: {
    zoneId: 'cyanotype_vault',
    bossName: TILESET_ECOLOGIES.cyanotype_vault?.boss.name ?? 'PRUSSIAN ARCHITECT',
    archetype: 'ochre_sovereign',
    soundId: 'prussian_architect',
    shockwaveRadiusMeters: 7.2,
    shockwaveKnockbackMeters: 4.2,
    ringAccentHex: 0x18e0d0,
    phasePatterns: {
      1: ['ground_fissure', 'cleave_sweep'],
      2: ['ground_fissure', 'cleave_sweep', 'halo_charge'],
      3: ['ground_fissure', 'cleave_sweep', 'halo_charge', 'piercing_lance'],
    },
  },
};

export const SECTOR2_CAPSTONE_PATTERN_IDS = [
  'cobalt_arc_sweep',
  'ferrofluid_eruption',
  'sodium_crucible_beam',
  'magnetic_vortex',
  'slag_fissure',
  'rail_barrage',
] as const;
export type Sector2CapstonePatternId = (typeof SECTOR2_CAPSTONE_PATTERN_IDS)[number];

const ACT2_TO_CAPSTONE_PATTERN: Readonly<Record<Act2BossPatternId, Sector2CapstonePatternId>> = {
  slag_cleave: 'cobalt_arc_sweep',
  ferrofluid_spike_ring: 'ferrofluid_eruption',
  sodium_beam_sweep: 'sodium_crucible_beam',
  magnetic_vortex_pull: 'magnetic_vortex',
  crucible_eruption: 'slag_fissure',
  cobalt_orbital_barrage: 'rail_barrage',
};

const ACT2_TO_BASE_BOSS_PATTERN: Readonly<Record<Act2BossPatternId, BossPatternId>> = {
  slag_cleave: 'cleave_sweep',
  ferrofluid_spike_ring: 'halo_charge',
  sodium_beam_sweep: 'piercing_lance',
  magnetic_vortex_pull: 'halo_charge',
  crucible_eruption: 'ground_fissure',
  cobalt_orbital_barrage: 'halo_charge',
};

export interface Sector2BossAddSpawnRequest {
  readonly bossEntity: number;
  readonly zoneId: Sector2ZoneId;
  readonly addKind: Act2EnemyKind;
  readonly count: number;
  readonly originX: number;
  readonly originZ: number;
  readonly level: number;
}

/** A live boss attack that hits this step; `enemies.ts` drains and applies them for every sector. */
export interface BossAttackEffect {
  readonly bossEntity: number;
  readonly bossArchetype: string;
  readonly capstonePattern: Sector2CapstonePatternId | BossPatternId;
  readonly attack: BossAttackInstance;
  readonly damage: number;
  readonly knockbackMeters: number;
  readonly ailment: 'burn' | 'shock' | null;
  readonly isVortexPull: boolean;
  readonly firstActiveStep: boolean;
}

export interface PhaseShiftKnockbackImpulse {
  readonly tick: number;
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId | Sector2ZoneId | Sector3ZoneId;
  readonly bossArchetype?: string;
  readonly bossName: string;
  readonly fromPhase: BossPhase;
  readonly toPhase: BossPhase;
  readonly originX: number;
  readonly originZ: number;
  readonly radiusMeters: number;
  readonly knockbackMeters: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly invulnTicks: number;
  readonly hpRatio: number;
}

export interface PhaseShiftRingTelegraph {
  readonly kind: 'phase_shift_ring';
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId;
  readonly sector2ZoneId?: Sector2ZoneId;
  readonly bossArchetype?: string;
  readonly ringAccentHex?: number;
  readonly phase: BossPhase;
  readonly originX: number;
  readonly originZ: number;
  readonly radiusMeters: number;
  readonly remainingTicks: number;
  readonly totalTicks: number;
  readonly progress: number;
  readonly active: boolean;
}

export interface LiveBossAttackTelegraph {
  readonly kind: 'boss_attack';
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId;
  readonly sector2ZoneId?: Sector2ZoneId;
  readonly bossArchetype?: string;
  readonly capstonePattern?: Sector2CapstonePatternId;
  readonly phase: BossPhase;
  readonly attack: BossAttackInstance;
  readonly progress: number;
  readonly active: boolean;
}

export interface LiveBossChoreographyState {
  /** See `RegisterLiveBossOptions.external`. */
  external?: boolean;
  readonly entity: Entity;
  sector: 1 | 2 | 3;
  /** False when nothing named the zone and `zoneId` is only the fallback. */
  zoneKnown: boolean;
  zoneId: Sector1ZoneBossId;
  sector2ZoneId: Sector2ZoneId | null;
  sector3ZoneId: Sector3ZoneId | null;
  bossArchetype: string;
  bossName: string;
  isCapstone: boolean;
  shockwaveRadiusMeters: number;
  shockwaveKnockbackMeters: number;
  ringAccentHex: number;
  phase: BossPhase;
  invulnTicks: number;
  phase2Triggered: boolean;
  phase3Triggered: boolean;
  sequencer: BossChoreographyState;
  activeCapstonePattern: Sector2CapstonePatternId | null;
  activeAct2Pattern: Act2BossPatternId | null;
  lastPhaseShiftKnockback: PhaseShiftKnockbackImpulse | null;
  phaseShiftHistory: PhaseShiftKnockbackImpulse[];
  activePhaseShiftRing: PhaseShiftRingTelegraph | null;
  activeAttackTelegraph: LiveBossAttackTelegraph | null;
}

interface WorldBossStore {
  readonly bosses: Map<Entity, LiveBossChoreographyState>;
  readonly pendingKnockbacks: PhaseShiftKnockbackImpulse[];
  readonly pendingAddSpawns: Sector2BossAddSpawnRequest[];
  readonly pendingAttackEffects: BossAttackEffect[];
}

const worldBossStores = new WeakMap<World, WorldBossStore>();

function getWorldBossStore(world: World): WorldBossStore {
  let store = worldBossStores.get(world);
  if (!store) {
    store = {
      bosses: new Map<Entity, LiveBossChoreographyState>(),
      pendingKnockbacks: [],
      pendingAddSpawns: [],
      pendingAttackEffects: [],
    };
    worldBossStores.set(world, store);
  }
  return store;
}

export function isSector1ZoneBossId(value: string | undefined | null): value is Sector1ZoneBossId {
  return value === 'corroded_noir' || value === 'subdeck_media' || value === 'cyanotype_vault';
}

export function getSector1ZoneBossSpec(zoneId: Sector1ZoneBossId): Sector1ZoneBossSpec {
  return SECTOR1_ZONE_BOSS_SPECS[zoneId];
}

/**
 * Id of the sound set of a registered Sector I or III zone boss; `undefined` for other bosses, and for
 * a boss whose zone is not known (it keeps the shared cues).
 */
export function zoneBossSoundId(world: World, entity: Entity): string | undefined {
  const state = worldBossStores.get(world)?.bosses.get(entity);
  if (!state?.zoneKnown) return undefined;
  if (state.sector === 3) return state.bossArchetype;
  return state.sector === 1 ? SECTOR1_ZONE_BOSS_SPECS[state.zoneId].soundId : undefined;
}

export interface RegisterLiveBossOptions {
  readonly zoneId?: string;
  readonly bossArchetype?: string;
  readonly isCapstone?: boolean;
  readonly seed?: number;
  readonly initialCooldownTicks?: number;
  /** Phases and attacks are run by another system (the finale); this module only stores and shows them. */
  readonly external?: boolean;
}

const COBALT_LEVIATHAN_SHOCKWAVE_RADIUS_M = 9.0;
const COBALT_LEVIATHAN_SHOCKWAVE_KNOCKBACK_M = 5.4;
const COBALT_LEVIATHAN_ACCENT_HEX = 0x18e0d0;

interface ResolvedBossConfig {
  sector: 1 | 2 | 3;
  zoneKnown: boolean;
  sector1ZoneId: Sector1ZoneBossId;
  sector2ZoneId: Sector2ZoneId | null;
  sector3ZoneId: Sector3ZoneId | null;
  bossArchetype: string;
  bossName: string;
  isCapstone: boolean;
  shockwaveRadiusMeters: number;
  shockwaveKnockbackMeters: number;
  ringAccentHex: number;
}

function resolveBossConfig(
  sim: SimInternal,
  entity: Entity,
  opts: RegisterLiveBossOptions,
): ResolvedBossConfig {
  const s2Meta = sim.sector2EntityMeta?.[entity as number];
  const candidate = opts.bossArchetype ?? opts.zoneId ?? s2Meta?.archetypeId ?? s2Meta?.zoneId;

  if (candidate && isSector1ZoneBossId(candidate)) {
    const spec = getSector1ZoneBossSpec(candidate);
    return {
      sector: 1,
      zoneKnown: true,
      sector1ZoneId: candidate,
      sector2ZoneId: null,
      sector3ZoneId: null,
      bossArchetype: 'ochre_sovereign',
      bossName: spec.bossName,
      isCapstone: false,
      shockwaveRadiusMeters: spec.shockwaveRadiusMeters,
      shockwaveKnockbackMeters: spec.shockwaveKnockbackMeters,
      ringAccentHex: spec.ringAccentHex,
    };
  }

  if (candidate && isSector3ZoneId(candidate)) {
    const profile = SECTOR3_ZONE_BOSS_PROFILES[candidate];
    return {
      sector: 3,
      zoneKnown: true,
      sector1ZoneId: 'corroded_noir',
      sector2ZoneId: null,
      sector3ZoneId: candidate,
      bossArchetype: profile.archetype,
      bossName: profile.bossName,
      isCapstone: false,
      shockwaveRadiusMeters: profile.shockwaveRadiusMeters,
      shockwaveKnockbackMeters: profile.shockwaveKnockbackMeters,
      ringAccentHex: profile.ringAccentHex,
    };
  }

  if (s2Meta || (candidate && (isSector2ZoneId(candidate) || resolveSector2BossInfo(candidate)))) {
    const info =
      (opts.bossArchetype ? resolveSector2BossInfo(opts.bossArchetype) : undefined) ??
      (s2Meta?.archetypeId ? resolveSector2BossInfo(s2Meta.archetypeId) : undefined) ??
      (candidate ? resolveSector2BossInfo(candidate) : undefined);
    const s2ZoneId: Sector2ZoneId =
      (s2Meta && isSector2ZoneId(s2Meta.zoneId) ? s2Meta.zoneId : undefined) ??
      (candidate && isSector2ZoneId(candidate) ? candidate : undefined) ??
      info?.zoneId ??
      'sodium_lightbox';
    const isCapstone = Boolean(
      opts.isCapstone ||
        s2Meta?.isCapstone ||
        opts.bossArchetype === 'cobalt_leviathan' ||
        opts.zoneId === 'cobalt_leviathan' ||
        s2Meta?.archetypeId === 'cobalt_leviathan' ||
        info?.isCapstone,
    );
    const zoneProfile = SECTOR2_ZONE_BOSS_PROFILES[s2ZoneId];
    const bossArchetype = isCapstone
      ? 'cobalt_leviathan'
      : (s2Meta?.archetypeId ?? info?.canonicalBossId ?? zoneProfile.bossId);
    const bossName = isCapstone ? ACT2_CAPSTONE_BOSS_SPEC.name : (info?.displayName ?? zoneProfile.bossName);
    return {
      sector: 2,
      zoneKnown: true,
      sector1ZoneId: 'cyanotype_vault',
      sector2ZoneId: s2ZoneId,
      sector3ZoneId: null,
      bossArchetype,
      bossName,
      isCapstone,
      shockwaveRadiusMeters: isCapstone
        ? COBALT_LEVIATHAN_SHOCKWAVE_RADIUS_M
        : zoneProfile.shockwaveRadiusMeters,
      shockwaveKnockbackMeters: isCapstone
        ? COBALT_LEVIATHAN_SHOCKWAVE_KNOCKBACK_M
        : zoneProfile.shockwaveKnockbackMeters,
      ringAccentHex: isCapstone ? COBALT_LEVIATHAN_ACCENT_HEX : zoneProfile.ringAccentHex,
    };
  }

  // Bosses without attacks of their own here borrow those of Sector I, but not its name or identity.
  const own = TILESET_ECOLOGIES[opts.zoneId ?? '']?.boss;
  const fallback = getSector1ZoneBossSpec('corroded_noir');
  return {
    sector: 1,
    zoneKnown: false,
    sector1ZoneId: 'corroded_noir',
    sector2ZoneId: null,
    sector3ZoneId: null,
    bossArchetype: own?.archetype ?? 'ochre_sovereign',
    bossName: own?.name ?? fallback.bossName,
    isCapstone: false,
    shockwaveRadiusMeters: fallback.shockwaveRadiusMeters,
    shockwaveKnockbackMeters: fallback.shockwaveKnockbackMeters,
    ringAccentHex: fallback.ringAccentHex,
  };
}

/**
 * Registers (or updates) live 3-phase choreography state for an `understudy` boss entity.
 */
export function registerLiveBoss(
  sim: SimInternal,
  entity: Entity,
  opts: RegisterLiveBossOptions = {},
): LiveBossChoreographyState {
  const store = getWorldBossStore(sim.world);
  const existing = store.bosses.get(entity);
  const hasOverride = Boolean(opts.zoneId || opts.bossArchetype || opts.isCapstone !== undefined);

  if (existing) {
    if (hasOverride) {
      const cfg = resolveBossConfig(sim, entity, opts);
      existing.sector = cfg.sector;
      existing.zoneKnown = cfg.zoneKnown;
      existing.zoneId = cfg.sector1ZoneId;
      existing.sector2ZoneId = cfg.sector2ZoneId;
      existing.sector3ZoneId = cfg.sector3ZoneId;
      existing.bossArchetype = cfg.bossArchetype;
      existing.bossName = cfg.bossName;
      existing.isCapstone = cfg.isCapstone;
      existing.shockwaveRadiusMeters = cfg.shockwaveRadiusMeters;
      existing.shockwaveKnockbackMeters = cfg.shockwaveKnockbackMeters;
      existing.ringAccentHex = cfg.ringAccentHex;
    }
    return existing;
  }

  const cfg = resolveBossConfig(sim, entity, opts);
  const h = entity.get(Health);
  const hpRatio = h && h.max > 0 ? Math.max(0, Math.min(1, h.hp / h.max)) : 1;
  const phase = resolveBossPhaseFromRatio(hpRatio);
  const clockSeed = sim.world.get(Clock)?.seed ?? sim.level.seed ?? 1;
  const bossSeed = opts.seed ?? (clockSeed ^ (((entity as number) & ENTITY_ID_MASK) * 0x9e3779b1)) | 0;
  const sequencer = createBossChoreography(bossSeed, hpRatio, opts.initialCooldownTicks ?? 12);

  const created: LiveBossChoreographyState = {
    entity,
    sector: cfg.sector,
    zoneKnown: cfg.zoneKnown,
    zoneId: cfg.sector1ZoneId,
    sector2ZoneId: cfg.sector2ZoneId,
    sector3ZoneId: cfg.sector3ZoneId,
    bossArchetype: cfg.bossArchetype,
    bossName: cfg.bossName,
    isCapstone: cfg.isCapstone,
    shockwaveRadiusMeters: cfg.shockwaveRadiusMeters,
    shockwaveKnockbackMeters: cfg.shockwaveKnockbackMeters,
    ringAccentHex: cfg.ringAccentHex,
    phase,
    invulnTicks: 0,
    phase2Triggered: phase >= 2,
    phase3Triggered: phase >= 3,
    sequencer,
    activeCapstonePattern: null,
    activeAct2Pattern: null,
    lastPhaseShiftKnockback: null,
    phaseShiftHistory: [],
    activePhaseShiftRing: null,
    activeAttackTelegraph: null,
  };
  if (opts.external) created.external = true;
  store.bosses.set(entity, created);
  return created;
}

/** Returns live boss choreography state for `entity`, or `undefined` if unregistered. */
export function getLiveBossState(world: World, entity: Entity): LiveBossChoreographyState | undefined {
  return worldBossStores.get(world)?.bosses.get(entity);
}

/** Removes boss choreography tracking for a defeated/destroyed boss entity. */
export function clearLiveBossState(world: World, entity: Entity): void {
  worldBossStores.get(world)?.bosses.delete(entity);
}

/** True while the boss is inside its `48`-tick (`0.8 s`) phase-shift invulnerability period. */
export function isBossInvulnerable(world: World, entity: Entity): boolean {
  const st = worldBossStores.get(world)?.bosses.get(entity);
  return st !== undefined && st.invulnTicks > 0;
}

/** Remaining invulnerability ticks (`0..48`) for a boss entity. */
export function getBossInvulnTicks(world: World, entity: Entity): number {
  return worldBossStores.get(world)?.bosses.get(entity)?.invulnTicks ?? 0;
}

/** Current boss HP phase (`1 | 2 | 3`) for a boss entity. */
export function getBossPhase(world: World, entity: Entity): BossPhase {
  return worldBossStores.get(world)?.bosses.get(entity)?.phase ?? 1;
}

/** Drains and returns all emitted `phaseShiftKnockback` impulses queued on `world`. */
export function drainPhaseShiftKnockbacks(world: World): PhaseShiftKnockbackImpulse[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingKnockbacks.length === 0) return [];
  return store.pendingKnockbacks.splice(0, store.pendingKnockbacks.length);
}

/** Drains queued Sector 2 boss phase add-spawn requests for `enemies.ts`. */
export function drainPendingBossAddSpawns(world: World): Sector2BossAddSpawnRequest[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingAddSpawns.length === 0) return [];
  return store.pendingAddSpawns.splice(0, store.pendingAddSpawns.length);
}

/** Drains queued boss attack hit/vortex effects for `enemies.ts`. */
export function drainPendingBossAttackEffects(world: World): BossAttackEffect[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingAttackEffects.length === 0) return [];
  return store.pendingAttackEffects.splice(0, store.pendingAttackEffects.length);
}

/** Returns active phase-shift shockwave ring telegraphs for all living bosses in `world`. */
export function getActivePhaseShiftRings(world: World): PhaseShiftRingTelegraph[] {
  const store = worldBossStores.get(world);
  if (!store) return [];
  const rings: PhaseShiftRingTelegraph[] = [];
  for (const st of store.bosses.values()) {
    if (st.activePhaseShiftRing?.active) rings.push(st.activePhaseShiftRing);
  }
  return rings;
}

/** Returns active attack telegraphs for all living bosses in `world`. */
export function getActiveLiveBossTelegraphs(world: World): LiveBossAttackTelegraph[] {
  const store = worldBossStores.get(world);
  if (!store) return [];
  const list: LiveBossAttackTelegraph[] = [];
  for (const st of store.bosses.values()) {
    if (st.activeAttackTelegraph?.active) list.push(st.activeAttackTelegraph);
  }
  return list;
}

/**
 * Evaluates a non-lethal boss hit against the `66%` (Phase 1 -> 2) and `33%` (Phase 2 -> 3)
 * HP thresholds. When crossed, grants `48` ticks (`0.8 s`) of invulnerability, emits a
 * `phaseShiftKnockback` shockwave impulse, pushes K-04 away if inside the shockwave radius,
 * and activates a `48`-tick floor shockwave ring telegraph.
 */
export function onBossDamaged(
  sim: SimInternal,
  entity: Entity,
  newHp: number,
  maxHp: number,
): PhaseShiftKnockbackImpulse | null {
  if (!sim.world.has(entity) || !entity.has(Enemy)) return null;
  if (newHp <= 0 || maxHp <= 0) return null;

  const state = registerLiveBoss(sim, entity);
  if (state.external) return null;
  const hpRatio = Math.max(0, Math.min(1, newHp / maxHp));
  const targetPhase = resolveBossPhaseFromRatio(hpRatio);

  const crossedPhase2 = targetPhase >= 2 && !state.phase2Triggered;
  const crossedPhase3 = targetPhase >= 3 && !state.phase3Triggered;
  if (!crossedPhase2 && !crossedPhase3) {
    return null;
  }

  const fromPhase = state.phase;
  state.phase = targetPhase;
  if (targetPhase >= 2) state.phase2Triggered = true;
  if (targetPhase >= 3) state.phase3Triggered = true;
  state.invulnTicks = BOSS_PHASE_SHIFT_INVULN_TICKS;

  // Cancel any in-flight attack windup cleanly so the 0.8s phase-shift pulse reads clearly.
  state.sequencer.phase = targetPhase;
  state.sequencer.currentAttack = null;
  state.sequencer.status = 'cooldown';
  state.sequencer.statusTick = 0;
  state.sequencer.cooldownRemaining = 12;
  state.activeAttackTelegraph = null;
  state.activeCapstonePattern = null;
  state.activeAct2Pattern = null;

  const bossPos = entity.get(Position);
  const bx = bossPos?.x ?? 0;
  const bz = bossPos?.z ?? 0;

  let dirX = 0;
  let dirZ = 1;
  if (sim.player && sim.world.has(sim.player)) {
    const pPos = must(sim.player.get(Position));
    const pRadius = sim.player.get(Body)?.radius ?? 0.4;
    const dx = pPos.x - bx;
    const dz = pPos.z - bz;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-6) {
      dirX = dx / dist;
      dirZ = dz / dist;
    }
    if (dist <= state.shockwaveRadiusMeters + pRadius) {
      moveCircle(
        sim.nav,
        pPos,
        dirX * state.shockwaveKnockbackMeters,
        dirZ * state.shockwaveKnockbackMeters,
        pRadius,
      );
      sim.player.set(Position, pPos);
    }
  }

  const tick = sim.world.get(Clock)?.tick ?? 0;
  const impulseZoneId = state.sector3ZoneId ?? state.sector2ZoneId ?? state.zoneId;
  const impulse: PhaseShiftKnockbackImpulse = {
    tick,
    entity: entity as number,
    zoneId: impulseZoneId,
    ...(state.sector !== 1 ? { bossArchetype: state.bossArchetype } : {}),
    bossName: state.bossName,
    fromPhase,
    toPhase: targetPhase,
    originX: bx,
    originZ: bz,
    radiusMeters: state.shockwaveRadiusMeters,
    knockbackMeters: state.shockwaveKnockbackMeters,
    dirX,
    dirZ,
    invulnTicks: BOSS_PHASE_SHIFT_INVULN_TICKS,
    hpRatio,
  };

  const store = getWorldBossStore(sim.world);
  state.lastPhaseShiftKnockback = impulse;
  state.phaseShiftHistory.push(impulse);
  store.pendingKnockbacks.push(impulse);

  state.activePhaseShiftRing = {
    kind: 'phase_shift_ring',
    entity: entity as number,
    zoneId: state.zoneId,
    ...(state.sector === 2 && state.sector2ZoneId
      ? {
          sector2ZoneId: state.sector2ZoneId,
          bossArchetype: state.bossArchetype,
          ringAccentHex: state.ringAccentHex,
        }
      : state.sector === 3
        ? { bossArchetype: state.bossArchetype, ringAccentHex: state.ringAccentHex }
        : {}),
    phase: targetPhase,
    originX: bx,
    originZ: bz,
    radiusMeters: state.shockwaveRadiusMeters,
    remainingTicks: BOSS_PHASE_SHIFT_INVULN_TICKS,
    totalTicks: BOSS_PHASE_SHIFT_INVULN_TICKS,
    progress: 0,
    active: true,
  };

  emit(sim, {
    type: 'telegraph',
    entity: entity as number,
    kind: 'understudy',
    ...(state.sector === 2
      ? {
          archetype: state.bossArchetype,
          phase: targetPhase,
          invulnTicks: BOSS_PHASE_SHIFT_INVULN_TICKS,
        }
      : {}),
    x: bx,
    z: bz,
    angle: 0,
    arc: TAU,
    range: state.shockwaveRadiusMeters,
    steps: BOSS_PHASE_SHIFT_INVULN_TICKS,
  });

  if (state.sector === 2) {
    emit(sim, {
      type: 'boss',
      action: 'phase',
      kind: state.bossArchetype,
      archetype: state.bossArchetype,
      phase: targetPhase,
      invulnTicks: BOSS_PHASE_SHIFT_INVULN_TICKS,
      x: bx,
      z: bz,
    });
    const E = entity.get(Enemy);
    const bossLevel = E?.level ?? 10;
    const s2Zone = state.sector2ZoneId ?? 'amber_dew';
    const addSpec = state.isCapstone
      ? ACT2_CAPSTONE_BOSS_SPEC.phases[targetPhase]
      : SECTOR2_ZONE_BOSS_PROFILES[s2Zone].phases[targetPhase];
    const addKind = state.isCapstone
      ? (addSpec as (typeof ACT2_CAPSTONE_BOSS_SPEC.phases)[BossPhase]).addKind
      : (addSpec as (typeof SECTOR2_ZONE_BOSS_PROFILES)[Sector2ZoneId]['phases'][BossPhase]).addArchetype;
    if (addSpec.addSpawnCount > 0 && addKind) {
      store.pendingAddSpawns.push({
        bossEntity: entity as number,
        zoneId: s2Zone,
        addKind,
        count: addSpec.addSpawnCount,
        originX: bx,
        originZ: bz,
        level: Math.max(1, bossLevel - 2),
      });
    }
  }

  return impulse;
}

function alignAttackToZonePhasePool(
  state: LiveBossChoreographyState,
  attack: BossAttackInstance,
): BossAttackInstance {
  const allowed = state.sector3ZoneId
    ? SECTOR3_ZONE_BOSS_PROFILES[state.sector3ZoneId].phases[state.phase].patterns
    : getSector1ZoneBossSpec(state.zoneId).phasePatterns[state.phase];
  if (allowed.includes(attack.pattern)) {
    return attack;
  }
  const picked = allowed[attack.attackIndex % allowed.length] ?? attack.pattern;
  const mapped = createBossAttackInstance(
    picked,
    state.phase,
    state.sequencer.seed,
    attack.attackIndex,
    attack.originX,
    attack.originZ,
    attack.targetX,
    attack.targetZ,
  );
  state.sequencer.currentAttack = mapped;
  state.sequencer.lastPattern = picked;
  return mapped;
}

function pickSector2Act2Pattern(state: LiveBossChoreographyState, attackIndex: number): Act2BossPatternId {
  if (state.isCapstone) {
    const seq = ACT2_CAPSTONE_BOSS_SPEC.phases[state.phase].attackSequence;
    return seq[Math.abs(attackIndex) % seq.length] ?? 'slag_cleave';
  }
  const zoneId = state.sector2ZoneId ?? 'sodium_lightbox';
  const seq = SECTOR2_ZONE_BOSS_PROFILES[zoneId].phases[state.phase].foundrySignatures;
  return seq[Math.abs(attackIndex) % seq.length] ?? 'slag_cleave';
}

function buildSector2BossAttackInstance(
  state: LiveBossChoreographyState,
  act2Pattern: Act2BossPatternId,
  attackIndex: number,
  originX: number,
  originZ: number,
  targetX: number,
  targetZ: number,
): BossAttackInstance {
  const spec = ACT2_CAPSTONE_ATTACK_SPECS[act2Pattern];
  const basePattern = ACT2_TO_BASE_BOSS_PATTERN[act2Pattern];
  const basePlan = resolvePatternPlan(basePattern, state.phase);
  const cadence = state.isCapstone
    ? ACT2_CAPSTONE_BOSS_SPEC.phases[state.phase].cadenceMultiplier
    : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? 'sodium_lightbox'].phases[state.phase]
        .cadenceMultiplier;
  const dmgScale = state.isCapstone
    ? ACT2_CAPSTONE_BOSS_SPEC.phases[state.phase].damageMultiplier
    : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? 'sodium_lightbox'].phases[state.phase]
        .damageMultiplier;

  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;

  const windupTicks = Math.max(18, Math.round(spec.windupSteps * cadence));
  const activeTicks = spec.activeSteps;
  const recoveryTicks = Math.max(14, Math.round(spec.recoverySteps * cadence));
  const plan = {
    ...basePlan,
    pattern: basePattern,
    phase: state.phase,
    callout: spec.callout,
    windupTicks,
    activeTicks,
    recoveryTicks,
    cooldownTicks: Math.max(16, Math.round(spec.cooldownSteps * cadence * 0.6)),
    arcRad: spec.arcRad,
    rangeMeters: spec.rangeMeters,
    innerRadiusMeters: spec.innerRadiusMeters,
    widthMeters: spec.widthMeters,
    subCount: spec.subCount,
    damageMultiplier: Number((spec.damageMult * dmgScale).toFixed(3)),
    knockbackMeters: spec.knockbackMeters,
  };
  const segments = buildAttackSegments(plan, originX, originZ, angle, state.sequencer.seed, attackIndex);

  return {
    attackIndex,
    pattern: basePattern,
    phase: state.phase,
    callout: spec.callout,
    shape: basePlan.shape,
    originX,
    originZ,
    targetX,
    targetZ,
    angle,
    windupTicks,
    activeTicks,
    recoveryTicks,
    arcRad: spec.arcRad,
    rangeMeters: spec.rangeMeters,
    innerRadiusMeters: spec.innerRadiusMeters,
    widthMeters: spec.widthMeters,
    subCount: spec.subCount,
    damageMultiplier: plan.damageMultiplier,
    knockbackMeters: spec.knockbackMeters,
    segments,
  };
}

/** Audio and view cue of a zone boss outside Sector II. */
function emitZoneBossEvent(
  sim: SimInternal,
  entity: Entity,
  state: LiveBossChoreographyState,
  action: 'telegraph' | 'attack',
  pos: { x: number; z: number },
): void {
  const soundId = zoneBossSoundId(sim.world, entity);
  emit(sim, {
    type: 'boss',
    action,
    kind: state.bossArchetype,
    ...(soundId ? { archetype: soundId } : {}),
    phase: state.phase,
    x: pos.x,
    z: pos.z,
  });
}

/**
 * Advances live boss invulnerability timers (`invulnTicks`), phase-shift ring telegraphs,
 * and 3-phase attack choreography once per `1/60 s` fixed step.
 */
export function stepLiveBossChoreography(sim: SimInternal): void {
  const store = getWorldBossStore(sim.world);
  const pPos = sim.player && sim.world.has(sim.player) ? sim.player.get(Position) : undefined;
  const targetX = pPos?.x ?? sim.level.start.x;
  const targetZ = pPos?.z ?? sim.level.start.z;

  // Prune dead or despawned bosses first.
  for (const ent of store.bosses.keys()) {
    if (!sim.world.has(ent) || !ent.has(Enemy)) {
      store.bosses.delete(ent);
    }
  }

  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = must(e.get(Enemy));
    if (E.kind !== 'understudy' || E.state === 'dead') continue;
    const h = must(e.get(Health));
    if (h.hp <= 0) continue;

    const state = registerLiveBoss(sim, e);
    if (state.external) continue;
    const floorDamageMult = sim.enemyExtra.get(e)?.floorDamage ?? 1;
    const pos = must(e.get(Position));

    if (state.invulnTicks > 0) {
      state.invulnTicks--;
      if (state.invulnTicks <= 0) {
        state.invulnTicks = 0;
        state.activePhaseShiftRing = null;
      } else if (state.activePhaseShiftRing) {
        const total = state.activePhaseShiftRing.totalTicks;
        state.activePhaseShiftRing = {
          ...state.activePhaseShiftRing,
          originX: pos.x,
          originZ: pos.z,
          remainingTicks: state.invulnTicks,
          progress: Math.max(0, Math.min(1, (total - state.invulnTicks) / total)),
          active: true,
        };
      }
    }

    const paused = !E.awake || state.invulnTicks > 0;
    const stepRes = stepBossChoreography(state.sequencer, {
      hp: h.hp,
      maxHp: h.max,
      bossX: pos.x,
      bossZ: pos.z,
      targetX,
      targetZ,
      paused,
    });

    if (state.sector === 2) {
      const startedTelegraph = stepRes.events.find((ev) => ev.type === 'telegraph_start');
      if (startedTelegraph && stepRes.telegraphingAttack) {
        const act2Pattern = pickSector2Act2Pattern(state, stepRes.telegraphingAttack.attackIndex);
        const capstonePattern = ACT2_TO_CAPSTONE_PATTERN[act2Pattern];
        const s2Attack = buildSector2BossAttackInstance(
          state,
          act2Pattern,
          stepRes.telegraphingAttack.attackIndex,
          pos.x,
          pos.z,
          targetX,
          targetZ,
        );
        state.sequencer.currentAttack = s2Attack;
        state.sequencer.lastPattern = s2Attack.pattern;
        state.activeAct2Pattern = act2Pattern;
        state.activeCapstonePattern = capstonePattern;

        emit(sim, {
          type: 'boss',
          action: 'telegraph',
          kind: state.bossArchetype,
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
        });
        emit(sim, {
          type: 'telegraph',
          entity: e as number,
          kind: 'understudy',
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
          angle: s2Attack.angle,
          arc: s2Attack.arcRad,
          range: s2Attack.rangeMeters,
          steps: s2Attack.windupTicks,
        });
      }

      const enteredActive = stepRes.events.some((ev) => ev.type === 'attack_active');
      if (enteredActive) {
        emit(sim, {
          type: 'boss',
          action: 'attack',
          kind: state.bossArchetype,
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
        });
      }

      if (stepRes.telegraphingAttack) {
        const activeAttack = state.sequencer.currentAttack ?? stepRes.telegraphingAttack;
        const progress = Math.max(0, Math.min(1, stepRes.statusTick / Math.max(1, activeAttack.windupTicks)));
        state.activeAttackTelegraph = {
          kind: 'boss_attack',
          entity: e as number,
          zoneId: state.zoneId,
          ...(state.sector2ZoneId ? { sector2ZoneId: state.sector2ZoneId } : {}),
          bossArchetype: state.bossArchetype,
          ...(state.activeCapstonePattern ? { capstonePattern: state.activeCapstonePattern } : {}),
          phase: state.phase,
          attack: activeAttack,
          progress,
          active: true,
        };
      } else if (stepRes.activeAttack) {
        const activeAttack = state.sequencer.currentAttack ?? stepRes.activeAttack;
        const act2Pattern = state.activeAct2Pattern ?? 'slag_cleave';
        const capstonePattern = state.activeCapstonePattern ?? ACT2_TO_CAPSTONE_PATTERN[act2Pattern];
        const spec = ACT2_CAPSTONE_ATTACK_SPECS[act2Pattern];
        const baseDamage = state.isCapstone
          ? ACT2_CAPSTONE_BOSS_SPEC.baseDamage
          : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? 'sodium_lightbox'].baseDamage;
        const levelScale = 1 + 0.14 * Math.max(0, E.level - 1);
        const damage = Math.round(baseDamage * floorDamageMult * levelScale * activeAttack.damageMultiplier);

        state.activeAttackTelegraph = {
          kind: 'boss_attack',
          entity: e as number,
          zoneId: state.zoneId,
          ...(state.sector2ZoneId ? { sector2ZoneId: state.sector2ZoneId } : {}),
          bossArchetype: state.bossArchetype,
          capstonePattern,
          phase: state.phase,
          attack: activeAttack,
          progress: 1,
          active: true,
        };

        store.pendingAttackEffects.push({
          bossEntity: e as number,
          bossArchetype: state.bossArchetype,
          capstonePattern,
          attack: activeAttack,
          damage,
          knockbackMeters: spec.knockbackMeters,
          ailment: spec.ailment === 'thermal_burn' ? 'burn' : spec.ailment === 'arc_shock' ? 'shock' : null,
          isVortexPull: act2Pattern === 'magnetic_vortex_pull',
          firstActiveStep: enteredActive || stepRes.statusTick === 0,
        });
      } else {
        state.activeAttackTelegraph = null;
      }
      continue;
    }

    if (stepRes.telegraphingAttack) {
      const aligned = alignAttackToZonePhasePool(state, stepRes.telegraphingAttack);
      const progress = Math.max(0, Math.min(1, stepRes.statusTick / Math.max(1, aligned.windupTicks)));
      state.activeAttackTelegraph = {
        kind: 'boss_attack',
        entity: e as number,
        zoneId: state.zoneId,
        phase: state.phase,
        attack: aligned,
        progress,
        active: true,
      };
      if (stepRes.events.some((ev) => ev.type === 'telegraph_start'))
        emitZoneBossEvent(sim, e, state, 'telegraph', pos);
    } else if (stepRes.activeAttack) {
      // the attack that was telegraphed, never re-drawn: what was shown is what hits
      const attack = stepRes.activeAttack;
      state.activeAttackTelegraph = {
        kind: 'boss_attack',
        entity: e as number,
        zoneId: state.zoneId,
        phase: state.phase,
        attack,
        progress: 1,
        active: true,
      };
      const firstActiveStep = stepRes.events.some((ev) => ev.type === 'attack_active');
      if (firstActiveStep) {
        emitZoneBossEvent(sim, e, state, 'attack', pos);
        store.pendingAttackEffects.push({
          bossEntity: e as number,
          bossArchetype: state.bossArchetype,
          capstonePattern: attack.pattern,
          attack,
          damage: Math.round(
            (state.sector3ZoneId
              ? SECTOR3_ZONE_BOSS_PROFILES[state.sector3ZoneId].baseDamage
              : ENEMY_STATS.understudy.damage) *
              floorDamageMult *
              (1 + ENEMY.levelScale * Math.max(0, E.level - 1)) *
              attack.damageMultiplier,
          ),
          knockbackMeters: attack.knockbackMeters,
          ailment: null,
          isVortexPull: false,
          firstActiveStep,
        });
      }
    } else {
      state.activeAttackTelegraph = null;
    }
  }
}

export interface BossSpawnAheadOptions {
  /** Minimum distance in metres ahead of K-04. Default `6`. */
  readonly minDistM?: number;
  /** Maximum distance in metres ahead of K-04. Default `8`. */
  readonly maxDistM?: number;
  /** Optional override for K-04 facing angle (radians). */
  readonly preferredAngle?: number;
  /** Boss collision radius in metres. Default `ENEMY_STATS.understudy.radius`. */
  readonly bodyRadius?: number;
}

export interface BossSpawnPlacementResult {
  readonly x: number;
  readonly z: number;
  readonly distanceM: number;
  readonly angleFromPlayer: number;
  readonly facingToPlayer: number;
  readonly walkable: boolean;
  readonly inRange: boolean;
  readonly hasLoS: boolean;
  readonly usedFallback: boolean;
}

const FORWARD_ANGLE_OFFSETS_DEG = [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75] as const;
const REAR_ANGLE_OFFSETS_DEG = [90, -90, 105, -105, 120, -120, 135, -135, 150, -150, 165, -165, 180] as const;

function buildCandidateDistances(minDistM: number, maxDistM: number): number[] {
  const ideal = (minDistM + maxDistM) * 0.5;
  const raw = [
    ideal,
    ideal - 0.5,
    ideal + 0.5,
    minDistM,
    maxDistM,
    (minDistM + ideal) * 0.5,
    (ideal + maxDistM) * 0.5,
  ];
  const out: number[] = [];
  for (const d of raw) {
    const clamped = Math.max(minDistM, Math.min(maxDistM, Number(d.toFixed(3))));
    if (!out.includes(clamped)) out.push(clamped);
  }
  return out;
}

/**
 * Finds a deterministic walkable floor position `6–8 m` ahead of K-04 (`minDistM..maxDistM`)
 * suitable for spawning a Sector 1 Zone Boss (`understudy`).
 */
export function findBossSpawnAheadOfPlayer(
  sim: SimInternal,
  opts: BossSpawnAheadOptions = {},
): BossSpawnPlacementResult {
  const minDistM = Math.max(1, opts.minDistM ?? BOSS_SPAWN_AHEAD_MIN_M);
  const maxDistM = Math.max(minDistM, opts.maxDistM ?? BOSS_SPAWN_AHEAD_MAX_M);
  const idealDistM = (minDistM + maxDistM) * 0.5;
  const bodyRadius = Math.max(0.25, opts.bodyRadius ?? ENEMY_STATS.understudy.radius);

  const pPos = sim.player && sim.world.has(sim.player) ? sim.player.get(Position) : undefined;
  const pFace = sim.player && sim.world.has(sim.player) ? sim.player.get(Facing) : undefined;
  const px = pPos?.x ?? sim.level.start.x;
  const pz = pPos?.z ?? sim.level.start.z;
  const forwardAngle = opts.preferredAngle ?? pFace?.angle ?? 0;

  const distances = buildCandidateDistances(minDistM, maxDistM);

  const makeResult = (
    x: number,
    z: number,
    hasLoS: boolean,
    usedFallback: boolean,
  ): BossSpawnPlacementResult => {
    const dx = x - px;
    const dz = z - pz;
    const distanceM = Math.hypot(dx, dz);
    const angleFromPlayer = distanceM > 1e-6 ? Math.atan2(dx, dz) : forwardAngle;
    const facingToPlayer = distanceM > 1e-6 ? Math.atan2(-dx, -dz) : forwardAngle + Math.PI;
    return {
      x,
      z,
      distanceM,
      angleFromPlayer,
      facingToPlayer,
      walkable: walkable(sim.nav, x, z),
      inRange: distanceM >= minDistM - 1e-4 && distanceM <= maxDistM + 1e-4,
      hasLoS,
      usedFallback,
    };
  };

  // Pass 1: Forward cone with clear Line of Sight + full body radius clearance.
  for (const offsetDeg of FORWARD_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (
        walkable(sim.nav, cx, cz) &&
        circleFree(sim.nav, cx, cz, bodyRadius) &&
        lineOfSight(sim.nav, sim.level, px, pz, cx, cz)
      ) {
        return makeResult(cx, cz, true, false);
      }
    }
  }

  // Pass 2: Forward cone walkable + circleFree (without requiring LoS), then 360-degree sweep with LoS.
  for (const offsetDeg of FORWARD_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (walkable(sim.nav, cx, cz) && circleFree(sim.nav, cx, cz, bodyRadius)) {
        return makeResult(cx, cz, lineOfSight(sim.nav, sim.level, px, pz, cx, cz), false);
      }
    }
  }

  for (const offsetDeg of REAR_ANGLE_OFFSETS_DEG) {
    const angle = forwardAngle + offsetDeg * DEG;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (const d of distances) {
      const cx = px + sin * d;
      const cz = pz + cos * d;
      if (walkable(sim.nav, cx, cz) && circleFree(sim.nav, cx, cz, bodyRadius)) {
        return makeResult(cx, cz, lineOfSight(sim.nav, sim.level, px, pz, cx, cz), false);
      }
    }
  }

  // Pass 3: Exhaustive walkable hex scan (in-range preferred, else best fallback tile).
  const fwdX = Math.sin(forwardAngle);
  const fwdZ = Math.cos(forwardAngle);
  let bestInRange: { x: number; z: number; score: number; los: boolean } | null = null;
  let bestFallback: { x: number; z: number; distErr: number; dist: number; los: boolean } | null = null;
  const tmp = { x: 0, z: 0 };

  for (let row = 0; row < sim.nav.h; row++) {
    for (let col = 0; col < sim.nav.w; col++) {
      if (sim.nav.walk[row * sim.nav.w + col] !== 1) continue;
      hexToWorld(col, row, tmp);
      const wx = tmp.x;
      const wz = tmp.z;
      const dx = wx - px;
      const dz = wz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5) continue;

      const free = circleFree(sim.nav, wx, wz, bodyRadius);
      if (dist >= minDistM && dist <= maxDistM && free) {
        const align = (dx * fwdX + dz * fwdZ) / dist;
        const los = lineOfSight(sim.nav, sim.level, px, pz, wx, wz);
        const score = (los ? 10 : 0) + align * 4 - Math.abs(dist - idealDistM);
        if (!bestInRange || score > bestInRange.score) {
          bestInRange = { x: wx, z: wz, score, los };
        }
      } else {
        const distErr = dist < minDistM ? minDistM - dist : dist > maxDistM ? dist - maxDistM : 0;
        const penalizedErr = distErr + (free ? 0 : 100);
        if (
          !bestFallback ||
          penalizedErr < bestFallback.distErr ||
          (penalizedErr === bestFallback.distErr && dist > bestFallback.dist)
        ) {
          bestFallback = {
            x: wx,
            z: wz,
            distErr: penalizedErr,
            dist,
            los: lineOfSight(sim.nav, sim.level, px, pz, wx, wz),
          };
        }
      }
    }
  }

  if (bestInRange) {
    return makeResult(bestInRange.x, bestInRange.z, bestInRange.los, false);
  }
  if (bestFallback) {
    return makeResult(bestFallback.x, bestFallback.z, bestFallback.los, true);
  }

  return makeResult(px, pz, false, true);
}
