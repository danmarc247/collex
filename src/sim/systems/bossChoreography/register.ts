import type { Entity } from 'koota';
import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import {
  ACT2_CAPSTONE_BOSS_SPEC,
  createBossChoreography,
  isLateBossZoneId,
  isSector2ZoneId,
  LATE_ZONE_BOSS_PROFILES,
  type LateBossZoneId,
  ownBossIdentity,
  resolveAct3BossPhase,
  resolveAct4BossPhase,
  resolveBossPhaseFromRatio,
  resolveSector2BossInfo,
  SECTOR2_ZONE_BOSS_PROFILES,
  type Sector2ZoneId,
  TILESET_ECOLOGIES,
} from '../../enemies';
import { Clock, Health } from '../../world/traits';
import type { SimInternal } from '../internal';
import {
  COBALT_LEVIATHAN_ACCENT_HEX,
  COBALT_LEVIATHAN_SHOCKWAVE_KNOCKBACK_M,
  COBALT_LEVIATHAN_SHOCKWAVE_RADIUS_M,
  DEFAULT_SECTOR1_ZONE_BOSS_ID,
  DEFAULT_SECTOR2_ZONE_ID,
  ENTITY_ID_MASK,
  getSector1ZoneBossSpec,
  isSector1ZoneBossId,
  type Sector1ZoneBossId,
} from './specs';
import { getWorldBossStore } from './state';
import type { LiveBossChoreographyState } from './types';

export interface RegisterLiveBossOptions {
  readonly zoneId?: string;
  readonly bossArchetype?: string;
  readonly isCapstone?: boolean;
  readonly seed?: number;
  readonly initialCooldownTicks?: number;
  /** Phases and attacks are run by another system (the finale); this module only stores and shows them. */
  readonly external?: boolean;
}

interface ResolvedBossConfig {
  sector: 1 | 2 | 3 | 4 | 5;
  zoneKnown: boolean;
  sector1ZoneId: Sector1ZoneBossId;
  sector2ZoneId: Sector2ZoneId | null;
  lateZoneId: LateBossZoneId | null;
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
      lateZoneId: null,
      bossArchetype: spec.archetype,
      bossName: spec.bossName,
      isCapstone: false,
      shockwaveRadiusMeters: spec.shockwaveRadiusMeters,
      shockwaveKnockbackMeters: spec.shockwaveKnockbackMeters,
      ringAccentHex: spec.ringAccentHex,
    };
  }

  if (candidate && isLateBossZoneId(candidate)) {
    const profile = LATE_ZONE_BOSS_PROFILES[candidate];
    return {
      sector: profile.sector,
      zoneKnown: true,
      sector1ZoneId: DEFAULT_SECTOR1_ZONE_BOSS_ID,
      sector2ZoneId: null,
      lateZoneId: candidate,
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
      DEFAULT_SECTOR2_ZONE_ID;
    const isCapstone = Boolean(
      opts.isCapstone ||
        s2Meta?.isCapstone ||
        opts.bossArchetype === ACT2_CAPSTONE_BOSS_SPEC.id ||
        opts.zoneId === ACT2_CAPSTONE_BOSS_SPEC.id ||
        s2Meta?.archetypeId === ACT2_CAPSTONE_BOSS_SPEC.id ||
        info?.isCapstone,
    );
    const zoneProfile = SECTOR2_ZONE_BOSS_PROFILES[s2ZoneId];
    const bossArchetype = isCapstone
      ? ACT2_CAPSTONE_BOSS_SPEC.id
      : (s2Meta?.archetypeId ?? info?.canonicalBossId ?? zoneProfile.bossId);
    const bossName = isCapstone ? ACT2_CAPSTONE_BOSS_SPEC.name : (info?.displayName ?? zoneProfile.bossName);
    return {
      sector: 2,
      zoneKnown: true,
      sector1ZoneId: DEFAULT_SECTOR1_ZONE_BOSS_ID,
      sector2ZoneId: s2ZoneId,
      lateZoneId: null,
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

  // a named zone without a boss would otherwise fight as the first boss of Sector I
  if (opts.zoneId && !TILESET_ECOLOGIES[opts.zoneId]) throw new Error(`No boss for zone ${opts.zoneId}`);
  const fallback = getSector1ZoneBossSpec(DEFAULT_SECTOR1_ZONE_BOSS_ID);
  const identityZoneId =
    opts.zoneId ?? (opts.external && !opts.bossArchetype ? SECTOR_CATALOG[5].finaleTileset : undefined);
  const own = ownBossIdentity(identityZoneId, fallback.archetype, fallback.bossName);
  return {
    sector: 1,
    zoneKnown: false,
    sector1ZoneId: DEFAULT_SECTOR1_ZONE_BOSS_ID,
    sector2ZoneId: null,
    lateZoneId: null,
    // the wet room of the finale has its own module, but its boss keeps its name
    bossArchetype: opts.bossArchetype ?? own.bossArchetype,
    bossName: own.bossName,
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
      existing.lateZoneId = cfg.lateZoneId;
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
  const phase =
    cfg.sector === 3
      ? resolveAct3BossPhase(hpRatio, 1)
      : cfg.sector === 4
        ? resolveAct4BossPhase(hpRatio, 1)
        : resolveBossPhaseFromRatio(hpRatio);
  const clockSeed = sim.world.get(Clock)?.seed ?? sim.level.seed ?? 1;
  const bossSeed = opts.seed ?? (clockSeed ^ (((entity as number) & ENTITY_ID_MASK) * 0x9e3779b1)) | 0;
  const sequencer = createBossChoreography(bossSeed, hpRatio, opts.initialCooldownTicks ?? 12);

  sequencer.phase = phase;
  const created: LiveBossChoreographyState = {
    entity,
    sector: cfg.sector,
    zoneKnown: cfg.zoneKnown,
    zoneId: cfg.sector1ZoneId,
    sector2ZoneId: cfg.sector2ZoneId,
    lateZoneId: cfg.lateZoneId,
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
