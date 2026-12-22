import type { Entity, World } from 'koota';
import { isPointInBossAttack } from '../ai/bossChoreography';
import {
  ENEMY_INERTIA_PROFILES,
  type EnemyInertiaProfile,
  resolveEnemySurfaceTraction,
  stepEnemyHexMove,
} from '../ai/enemyLocomotion';
import {
  createFixedPostState,
  createRoomPackMemberState,
  createSmallCorridorState,
  type FixedPostState,
  ROAMING_TUNING,
  type RoomPackMemberState,
  type SmallCorridorState,
  stepFixedPost,
  stepRoomPack,
  stepSmallCorridor,
  type Vec2XZ,
} from '../ai/enemyRoaming';
import {
  ACT2_AFFIX_DEFS,
  ACT2_ENEMY_ROSTER,
  type Act2AffixId,
  type Act2EnemyKind,
  isAct2PhaseWindowActive,
} from '../enemies/act2FoundryRoster';
import { Paint } from '../events';
import { type EnemyKind, type Room, roomAt, roomInMetres, Surface } from '../level';
import { cellAt, lineOfSight } from '../nav';
import {
  Body,
  Clock,
  Decoy,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../traits';
import { BARKS, BOSS_ATTACKS, DODGE, ENEMY, ENEMY_STATS, type EnemyStats, PAINT_RULES } from '../tuning';
import { applyAilmentBuildup } from './ailments';
import {
  drainPendingBossAddSpawns,
  drainPendingBossAttackEffects,
  getActiveLiveBossTelegraphs,
  isBossInvulnerable,
  registerLiveBoss,
} from './bossChoreography';
import { campaignEnemyLevel } from './campaignXp';
import { moveCircle } from './collide';
import {
  applyPlayerArmorShred,
  type EnemyLiveState,
  enemyDamage,
  enemyFightLevel,
  enemyMaxHp,
  getEnemyBaseHpMult,
  getEnemyLiveState,
  hurtPlayer,
  levelMult,
  setEnemyLiveState,
  spawnEnemy,
  stepPlayerArmorShred,
  wakePack,
} from './combat';
import { DEATH_BLAST_WARN_STEPS, takeDueDeathBlasts } from './deathBlasts';

export { type EnemyLiveState, getEnemyLiveState };

import {
  assignCampaignAffixesWithAntiClumping,
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  type CampaignAffixSpawnInput,
  ENEMY_AFFIX_POOL,
  type EnemyAffixCategory,
  type EnemyAffixId,
  resolveAct2AffixesFromCampaign,
  SECTOR1_BARRED_AFFIXES,
} from './enemyAffixes';
import { SMELTER_AURA_RADIUS } from './enemyAuras';
import { type EnemyLevelRole, rollEnemySpawnLevel } from './enemyLevelScaling';
import { minWarnSteps } from './hitLimits';
import { angleDiff, type EnemyExtra, emit, must, run, type SimInternal, turnToward } from './internal';
import { MARKED_ATTACK_RANGE, MarkedAttacks } from './markedAttacks';
import { paintAt } from './paint';
import { steerChase, steerOut, type TacticRec, tacticsBegin, tacticsIntent } from './tactics';

const STEP_S = 1 / 60;
const TAU = Math.PI * 2;
const SEP_CELL = 2;
const ID_MASK = 0xfffff;

const UNDERSTUDY_INERTIA_PROFILE: EnemyInertiaProfile = {
  id: 'enforcer',
  mass: 1.4,
  friction: 0.95,
  maxSpeed: ENEMY_STATS.understudy.speed,
  radius: ENEMY_STATS.understudy.radius,
  accelRate: 6.5,
  decelRate: 11.0,
  turnRateRadPerSec: 10.0,
  turnSpeedRetention: 0.85,
  microTurnMaxRad: (24 * Math.PI) / 180,
  pivotBrakeMult: 1.8,
  cornerGlideMaxOverlap: 0.22,
  cornerGlideNudge: 0.1,
  flying: false,
};

type RoamingEntry =
  | { kind: 'fixed_post'; state: FixedPostState; entrySafe: boolean }
  | { kind: 'small_corridor'; state: SmallCorridorState; entrySafe: boolean }
  | { kind: 'room_pack'; state: RoomPackMemberState; entrySafe: boolean };

const roamingByWorld = new WeakMap<World, Map<Entity, RoamingEntry>>();

function getRoamingMap(world: World): Map<Entity, RoamingEntry> {
  let map = roamingByWorld.get(world);
  if (!map) {
    map = new Map<Entity, RoamingEntry>();
    roamingByWorld.set(world, map);
  }
  return map;
}

function enemyRoleAndCategory(
  kind: EnemyKind,
  elite: boolean,
): { role: EnemyLevelRole; category: EnemyAffixCategory } {
  if (kind === 'understudy') {
    return { role: 'boss', category: 'boss' };
  }
  if (elite) {
    return { role: 'elite', category: 'rare' };
  }
  if (kind === 'runner' || kind === 'drone') {
    return { role: 'swarm', category: 'common' };
  }
  if (kind === 'enforcer') {
    return { role: 'heavy', category: 'common' };
  }
  if (kind === 'heretic') {
    return { role: 'core', category: 'common' };
  }
  return { role: 'common', category: 'common' };
}

function computeAffixAggregate(affixes: readonly EnemyAffixId[]): {
  hpMult: number;
  damageMult: number;
  speedMult: number;
  armorBonus: number;
} {
  let hpMult = 1;
  let damageMult = 1;
  let speedMult = 1;
  let armorBonus = 0;
  for (const id of affixes) {
    const def = ENEMY_AFFIX_POOL[id];
    hpMult *= def.hpMult;
    damageMult *= def.damageMult;
    speedMult *= def.speedMult;
    armorBonus += def.armorBonus;
  }
  return { hpMult, damageMult, speedMult, armorBonus };
}

const smelterHeatByWorld = new WeakMap<World, Map<Entity, number>>();

function getSmelterHeatMap(world: World): Map<Entity, number> {
  let map = smelterHeatByWorld.get(world);
  if (!map) {
    map = new Map<Entity, number>();
    smelterHeatByWorld.set(world, map);
  }
  return map;
}

function isAct2EnemyKind(value: string | undefined): value is Act2EnemyKind {
  return (
    value === 'foundry_smelter' ||
    value === 'ferrofluid_hound' ||
    value === 'sodium_arc_drone' ||
    value === 'slag_brute'
  );
}

function resolveEffectiveEnemyStats(
  E: { kind: EnemyKind },
  live: EnemyLiveState | undefined,
  s2MetaArchetype?: string,
): EnemyStats {
  const arch = live?.archetypeId ?? s2MetaArchetype;
  if (!isAct2EnemyKind(arch)) {
    return ENEMY_STATS[E.kind];
  }
  const base = ENEMY_STATS[E.kind];
  const def = ACT2_ENEMY_ROSTER[arch];
  switch (arch) {
    case 'foundry_smelter':
      return {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'canister',
        windup: def.telegraphSteps,
        active: 1,
        recover: 30,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: def.keepMin,
        keepMax: def.keepMax,
      };
    case 'ferrofluid_hound':
      return {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'lunge',
        windup: def.telegraphSteps,
        active: def.mechanic.kind === 'ferrofluid_lunge' ? def.mechanic.lungeSteps : base.active,
        recover: 24,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: 0,
        keepMax: 0,
      };
    case 'sodium_arc_drone':
      return {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'zap',
        windup: def.telegraphSteps,
        active: 1,
        recover: 20,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: def.keepMin,
        keepMax: def.keepMax,
      };
    case 'slag_brute':
      return {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'slam',
        windup: def.telegraphSteps,
        active: 3,
        recover: 30,
        cooldown: def.attackCooldown,
        reach: def.mechanic.kind === 'slag_slam' ? def.mechanic.slamRadius : base.reach,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: 0,
        keepMax: 0,
      };
  }
}

function computeAct2AffixAggregate(affixes: readonly Act2AffixId[]): {
  hpMult: number;
  damageMult: number;
  speedMult: number;
  armorBonus: number;
} {
  let hpMult = 1;
  let damageMult = 1;
  let speedMult = 1;
  let armorBonus = 0;
  for (let i = 0; i < affixes.length; i++) {
    const id = affixes[i];
    if (!id) continue;
    const def = ACT2_AFFIX_DEFS[id];
    if (i === 0) hpMult *= def.hpMult;
    damageMult *= i === 0 ? def.damageMult : 1.1;
    speedMult *= def.speedMult;
    armorBonus += def.armorBonus;
  }
  return { hpMult, damageMult, speedMult, armorBonus };
}

function syncSector2LiveMeta(sim: SimInternal, e: Entity, live: EnemyLiveState): EnemyLiveState {
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  if (!s2Meta || live.archetypeId === s2Meta.archetypeId) {
    return live;
  }
  const act2Affixes = s2Meta.isBoss
    ? ([] as Act2AffixId[])
    : s2Meta.act2Affixes.length > 0
      ? ([...s2Meta.act2Affixes] as Act2AffixId[])
      : resolveAct2AffixesFromCampaign(live.affixes);
  const h = e.get(Health);
  const maxHp = h?.max ?? 100;
  const hasShielded = act2Affixes.includes('shielded');
  const maxShieldPool = hasShielded ? Math.round(maxHp * ACT2_AFFIX_DEFS.shielded.shieldRatio) : 0;
  const ferroArmor =
    s2Meta.archetypeId === 'ferrofluid_hound' &&
    ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
      ? ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.ferroArmorMax
      : 0;
  const next: EnemyLiveState = {
    ...live,
    archetypeId: s2Meta.archetypeId,
    act2Affixes,
    shieldPool: live.shieldPool ?? maxShieldPool,
    maxShieldPool: live.maxShieldPool ?? maxShieldPool,
    shieldRegenDelaySteps: live.shieldRegenDelaySteps ?? 0,
    ferroArmor: live.ferroArmor ?? ferroArmor,
    regenCooldownSteps: live.regenCooldownSteps ?? 0,
    arcChainCooldownSteps: live.arcChainCooldownSteps ?? 0,
  };
  setEnemyLiveState(sim.world, e, next);
  if (s2Meta.isBoss) {
    registerLiveBoss(sim, e, {
      zoneId: s2Meta.zoneId,
      bossArchetype: s2Meta.archetypeId,
      isCapstone: s2Meta.isCapstone,
    });
  }
  return next;
}

/**
 * Assigns frozen spawn levels (`-2..+2` non-boss, `playerLevel + 3` boss) and rolls campaign
 * 12-affix progression with spatial anti-clumping for all uninitialized enemies in `sim.world`.
 */
export function initializeLiveEnemies(sim: SimInternal, includeReferenceLv1 = true): void {
  const enemies = sim.world.query(Enemy, Position, Health);
  const uninitialized: Entity[] = [];
  const existingAffixed: { x: number; z: number; category: EnemyAffixCategory; clusterCount: number }[] = [];

  const r = run(sim.world);
  const playerLevel = Math.max(1, Math.floor(r.level));
  const skipRefLv1 = !includeReferenceLv1 && r.scene === 'reference' && playerLevel === 1;

  for (const e of enemies) {
    const live = getEnemyLiveState(sim.world, e);
    if (!live) {
      if (skipRefLv1) {
        const E = must(e.get(Enemy));
        if (E.kind !== 'understudy') continue;
      }
      uninitialized.push(e);
    } else {
      syncSector2LiveMeta(sim, e, live);
      if (live.affixes.length > 0) {
        const p = must(e.get(Position));
        existingAffixed.push({ x: p.x, z: p.z, category: live.category, clusterCount: 1 });
      }
    }
  }
  if (uninitialized.length === 0) return;

  // Recompute cluster counts among pre-existing affixed enemies.
  const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;
  const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
  for (let i = 0; i < existingAffixed.length; i++) {
    const a = existingAffixed[i];
    if (!a) continue;
    for (let j = i + 1; j < existingAffixed.length; j++) {
      const b = existingAffixed[j];
      if (!b) continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      if (dx * dx + dz * dz <= clusterRadiusSq) {
        a.clusterCount++;
        b.clusterCount++;
      }
    }
  }

  const seed = must(sim.world.get(Clock)).seed;
  const zoneId = r.scene;
  const floorIndex = Math.max(1, r.depth || 1);

  const pendingMeta: {
    entity: Entity;
    E: EnemyRec;
    pos: { x: number; z: number };
    role: EnemyLevelRole;
    category: EnemyAffixCategory;
    spawnLevel: number;
    s2Meta:
      | ReturnType<NonNullable<SimInternal['sector2EntityMeta']>[number] extends infer T ? () => T : never>
      | undefined;
  }[] = [];
  const affixInputs: CampaignAffixSpawnInput[] = [];
  const campaign = campaignEnemyLevel(sim);

  for (const e of uninitialized) {
    const E = must(e.get(Enemy));
    const pos = must(e.get(Position));
    const s2Meta = sim.sector2EntityMeta?.[e as number];
    const { role, category } = enemyRoleAndCategory(E.kind, E.elite);
    const enemyKey = (e as number) & ID_MASK;
    const shouldUseS2Level =
      s2Meta !== undefined &&
      (campaign
        ? !campaign.followsPlayer
        : E.kind === 'understudy'
          ? s2Meta.isBoss && s2Meta.spawnLevel >= playerLevel + 3
          : playerLevel <= s2Meta.spawnLevel + 2);
    const spawnLevel = shouldUseS2Level
      ? s2Meta.spawnLevel
      : rollEnemySpawnLevel({
          seed,
          zoneId,
          floorIndex,
          enemyId: enemyKey,
          characterLevel: campaign?.level ?? playerLevel,
          role,
        }).level;
    pendingMeta.push({
      entity: e,
      E,
      pos,
      role,
      category,
      spawnLevel,
      s2Meta,
    });
    if (!s2Meta) {
      affixInputs.push({
        id: enemyKey,
        x: pos.x,
        z: pos.z,
        category,
        unitLevel: spawnLevel,
      });
    }
  }

  const affixAssignments =
    affixInputs.length > 0
      ? assignCampaignAffixesWithAntiClumping(
          affixInputs,
          seed,
          r.scene === 'tenement' ? SECTOR1_BARRED_AFFIXES : [],
        )
      : [];
  let affixCursor = 0;

  for (let i = 0; i < pendingMeta.length; i++) {
    const meta = pendingMeta[i];
    if (!meta) continue;

    let affixes: readonly EnemyAffixId[] = [];
    let act2Affixes: Act2AffixId[] = [];
    let strippedByAntiClump = false;
    let useAct2Multipliers = false;

    if (meta.s2Meta) {
      if (!meta.s2Meta.isBoss && meta.E.kind !== 'understudy') {
        affixes = meta.s2Meta.affixes as readonly EnemyAffixId[];
        act2Affixes =
          meta.s2Meta.act2Affixes.length > 0
            ? ([...meta.s2Meta.act2Affixes] as Act2AffixId[])
            : resolveAct2AffixesFromCampaign(affixes);
        useAct2Multipliers = affixes.length === 0 && act2Affixes.length > 0;
      }
    } else {
      const assigned = affixAssignments[affixCursor++];
      if (!assigned) continue;
      affixes = assigned.affixes;
      strippedByAntiClump = assigned.strippedByAntiClump;

      // Enforce anti-clumping against any pre-existing affixed enemies (e.g. boss summons).
      if (affixes.length > 0 && existingAffixed.length > 0) {
        let blocked = false;
        const nearby: typeof existingAffixed = [];
        for (const existing of existingAffixed) {
          const dx = meta.pos.x - existing.x;
          const dz = meta.pos.z - existing.z;
          const d2 = dx * dx + dz * dz;
          if (meta.category === 'common' && existing.category === 'common' && d2 < minSepSq) {
            blocked = true;
            break;
          }
          if (d2 <= clusterRadiusSq) {
            if (existing.clusterCount >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
              blocked = true;
              break;
            }
            nearby.push(existing);
          }
        }
        if (!blocked && nearby.length >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
          blocked = true;
        }
        if (blocked) {
          affixes = [];
          strippedByAntiClump = true;
        } else {
          for (const n of nearby) n.clusterCount++;
          existingAffixed.push({
            x: meta.pos.x,
            z: meta.pos.z,
            category: meta.category,
            clusterCount: 1 + nearby.length,
          });
        }
      } else if (affixes.length > 0) {
        existingAffixed.push({
          x: meta.pos.x,
          z: meta.pos.z,
          category: meta.category,
          clusterCount: 1,
        });
      }
    }

    const agg = useAct2Multipliers ? computeAct2AffixAggregate(act2Affixes) : computeAffixAggregate(affixes);
    const baseHpMult = getEnemyBaseHpMult(sim.world, meta.entity);
    const nextE = { ...meta.E, level: meta.spawnLevel };
    meta.entity.set(Enemy, nextE);

    const h = must(meta.entity.get(Health));
    let nextMax = h.max;
    if (h.max < 100_000) {
      const s2Arch = meta.s2Meta?.archetypeId;
      const baseHp =
        !meta.s2Meta?.isBoss && isAct2EnemyKind(s2Arch)
          ? ACT2_ENEMY_ROSTER[s2Arch].hp *
            levelMult(meta.spawnLevel) *
            (!useAct2Multipliers && nextE.elite ? ENEMY.eliteHp : 1)
          : enemyMaxHp(nextE.kind, meta.spawnLevel, nextE.elite);
      nextMax = Math.max(1, Math.round(baseHp * baseHpMult * agg.hpMult));
      const hpRatio = h.max > 0 ? Math.min(1, Math.max(0, h.hp / h.max)) : 1;
      const nextHp = h.hp > 0 ? Math.max(1, Math.round(hpRatio * nextMax)) : 0;
      meta.entity.set(Health, { hp: nextHp, max: nextMax });
    }

    const hasShielded = act2Affixes.includes('shielded');
    const maxShieldPool = hasShielded ? Math.round(nextMax * ACT2_AFFIX_DEFS.shielded.shieldRatio) : 0;
    const ferroArmor =
      meta.s2Meta?.archetypeId === 'ferrofluid_hound' &&
      ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
        ? ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.ferroArmorMax
        : 0;

    setEnemyLiveState(sim.world, meta.entity, {
      spawnLevel: meta.spawnLevel,
      frozenAtSpawn: true,
      role: meta.role,
      category: meta.category,
      affixes,
      strippedByAntiClump,
      affixHpMult: agg.hpMult,
      affixDamageMult: agg.damageMult,
      affixSpeedMult: agg.speedMult,
      affixArmorBonus: agg.armorBonus,
      baseHpMult,
      ...(meta.s2Meta ? { archetypeId: meta.s2Meta.archetypeId, act2Affixes } : {}),
      shieldPool: maxShieldPool,
      maxShieldPool,
      shieldRegenDelaySteps: 0,
      ferroArmor,
      regenCooldownSteps: 0,
      arcChainCooldownSteps: 0,
    });

    if (meta.s2Meta?.isBoss) {
      registerLiveBoss(sim, meta.entity, {
        zoneId: meta.s2Meta.zoneId,
        bossArchetype: meta.s2Meta.archetypeId,
        isCapstone: meta.s2Meta.isCapstone,
      });
    }
  }
}

function inertiaProfileFor(kind: EnemyKind, radius: number): EnemyInertiaProfile {
  const base = kind === 'understudy' ? UNDERSTUDY_INERTIA_PROFILE : ENEMY_INERTIA_PROFILES[kind];
  if (Math.abs(radius - base.radius) <= 1e-6) return base;
  return { ...base, radius };
}

function roamingHeadingToFacing(heading: number): number {
  return Math.atan2(Math.cos(heading), Math.sin(heading));
}

function facingToRoamingHeading(angle: number): number {
  return Math.atan2(Math.cos(angle), Math.sin(angle));
}

function isWalkableCell(sim: SimInternal, x: number, z: number): boolean {
  const c = cellAt(sim.nav, x, z);
  return c >= 0 && sim.nav.walk[c] === 1;
}

function buildCorridorWaypoints(sim: SimInternal, room: Room, pos: Vec2XZ): Vec2XZ[] | null {
  const { x: cx, z: cz, w, h } = roomInMetres(room);
  const horizontal = w >= h;
  const halfSpan = Math.max(2.5, Math.min(6.0, (horizontal ? w : h) * 0.4));
  const a: Vec2XZ = horizontal ? { x: cx - halfSpan, z: cz } : { x: cx, z: cz - halfSpan };
  const b: Vec2XZ = horizontal ? { x: cx + halfSpan, z: cz } : { x: cx, z: cz + halfSpan };
  const start = sim.level.start;
  const safeDist = ROAMING_TUNING.entrySafeBufferM;
  if (
    !isWalkableCell(sim, a.x, a.z) ||
    !isWalkableCell(sim, b.x, b.z) ||
    Math.hypot(a.x - start.x, a.z - start.z) < safeDist ||
    Math.hypot(b.x - start.x, b.z - start.z) < safeDist ||
    Math.hypot(b.x - a.x, b.z - a.z) < 4
  ) {
    return null;
  }
  const dA = Math.hypot(pos.x - a.x, pos.z - a.z);
  const dB = Math.hypot(pos.x - b.x, pos.z - b.z);
  return dA <= dB ? [a, b] : [b, a];
}

function ensureRoamingEntry(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  pos: { x: number; z: number },
  fac: { angle: number },
): RoamingEntry {
  const map = getRoamingMap(sim.world);
  const existing = map.get(e);
  if (existing) return existing;

  const start = sim.level.start;
  const entrySafe = Math.hypot(pos.x - start.x, pos.z - start.z) >= ROAMING_TUNING.entrySafeBufferM;
  const room = roomAt(sim.level.rooms, pos.x, pos.z);

  let created: RoamingEntry;
  if (
    ex.guard ||
    E.kind === 'understudy' ||
    !room ||
    room.kind === 'elite' ||
    room.kind === 'boss' ||
    room.kind === 'start' ||
    room.kind === 'exit' ||
    room.kind === 'vendor'
  ) {
    created = {
      kind: 'fixed_post',
      entrySafe,
      state: createFixedPostState({
        anchor: { x: pos.x, z: pos.z },
        baseHeading: facingToRoamingHeading(fac.angle),
        moveSpeed: Math.max(0.5, S.speed * 0.5),
        returnSpeed: Math.max(0.5, S.speed * 0.45),
      }),
    };
  } else if (room.kind === 'corridor') {
    const waypoints = buildCorridorWaypoints(sim, room, pos);
    if (waypoints) {
      created = {
        kind: 'small_corridor',
        entrySafe,
        state: createSmallCorridorState({
          waypoints,
          position: { x: pos.x, z: pos.z },
          heading: facingToRoamingHeading(fac.angle),
          moveSpeed: Math.max(0.5, S.speed * 0.55),
          validateSpan: false,
        }),
      };
    } else {
      created = {
        kind: 'fixed_post',
        entrySafe,
        state: createFixedPostState({
          anchor: { x: pos.x, z: pos.z },
          baseHeading: facingToRoamingHeading(fac.angle),
          moveSpeed: Math.max(0.5, S.speed * 0.5),
          returnSpeed: Math.max(0.5, S.speed * 0.45),
        }),
      };
    }
  } else {
    const area = roomInMetres(room);
    const roomRadiusM = Math.max(2, Math.min(area.w, area.h) * 0.42);
    created = {
      kind: 'room_pack',
      entrySafe,
      state: createRoomPackMemberState({
        id: String((e as number) & ID_MASK),
        packId: E.pack,
        roomCenter: { x: area.x, z: area.z },
        roomRadiusM,
        position: { x: pos.x, z: pos.z },
        territorialSpacingM: Math.min(
          ROAMING_TUNING.roomPackDefaultSpacingM,
          Math.max(1.2, roomRadiusM * 0.6),
        ),
        moveSpeed: Math.max(0.5, S.speed * 0.45),
        aggroSpeed: Math.max(0.5, S.speed),
        heading: facingToRoamingHeading(fac.angle),
      }),
    };
  }

  map.set(e, created);
  return created;
}

/* Scratch buffers, reused between steps. */
let xs = new Float64Array(256);
let zs = new Float64Array(256);
let rs = new Float64Array(256);
let pushX = new Float64Array(256);
let pushZ = new Float64Array(256);
let next = new Int32Array(256);
let head = new Int32Array(0);

function ensure(n: number): void {
  if (xs.length >= n) return;
  const m = Math.max(n, xs.length * 2);
  xs = new Float64Array(m);
  zs = new Float64Array(m);
  rs = new Float64Array(m);
  pushX = new Float64Array(m);
  pushZ = new Float64Array(m);
  next = new Int32Array(m);
}

type EnemyRec = NonNullable<ReturnType<typeof readEnemy>>;
const readEnemy = (e: Entity) => e.get(Enemy);

interface Target {
  x: number;
  z: number;
  r: number;
}

function phaseSteps(E: EnemyRec, S: EnemyStats) {
  if (E.kind === 'understudy') return BOSS_ATTACKS[E.attack] ?? BOSS_ATTACKS[0];
  return S;
}

function beginWindup(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  pos: { x: number; z: number },
  fac: { angle: number },
  t: Target,
): void {
  const angle = Math.atan2(t.x - pos.x, t.z - pos.z);
  fac.angle = angle;
  if (E.kind === 'understudy') {
    E.attack = ex.summonPending ? 2 : E.attack === 0 ? 1 : 0;
    ex.summonPending = false;
  }
  E.state = 'windup';
  E.stateSteps = 0;
  ex.struck = false;
  const id = e as number;
  const live = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[id];
  const archetype = live?.archetypeId ?? s2Meta?.archetypeId;
  const damage = attackDamage(E, ex, live, archetype);
  // A canister's marker also runs while it flies, so its throw needs no longer wind-up.
  const flight = S.shape === 'canister' && archetype !== 'foundry_smelter' ? ENEMY.canisterSteps : 0;
  const minimum = minWarnSteps(damage, live?.spawnLevel ?? E.level) - flight;
  const steps = Math.max(phaseSteps(E, S).windup, minimum);
  ex.warn = steps;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const tele = (x: number, z: number, arc: number, range: number, n: number, facing = angle) =>
    emit(sim, {
      type: 'telegraph',
      entity: id,
      kind: E.kind,
      x,
      z,
      angle: facing,
      arc,
      range,
      steps: n,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
    });
  if (archetype === 'foundry_smelter') {
    // One line per bolt, ending when the bolts leave.
    const { attackRange, projectileRadius } = ACT2_ENEMY_ROSTER.foundry_smelter;
    ex.tx = t.x;
    ex.tz = t.z;
    const length = S.radius + attackRange + projectileRadius;
    for (const lane of smelterLanes(angle)) tele(pos.x, pos.z, 0, length, steps, lane);
    return;
  }
  switch (S.shape) {
    case 'lunge':
      ex.tx = pos.x;
      ex.tz = pos.z;
      tele(pos.x, pos.z, S.arc, S.reach, steps);
      break;
    case 'arc':
    case 'zap':
      tele(pos.x, pos.z, S.arc, S.reach, steps);
      break;
    case 'slam':
      ex.tx = pos.x + sin * ENEMY.slamOffset;
      ex.tz = pos.z + cos * ENEMY.slamOffset;
      tele(ex.tx, ex.tz, TAU, S.reach, steps);
      break;
    case 'canister':
      ex.tx = t.x;
      ex.tz = t.z;
      tele(t.x, t.z, TAU, ENEMY.canisterPool, steps + ENEMY.canisterSteps);
      break;
    case 'boss':
      if (E.attack === 0) tele(pos.x, pos.z, S.arc, S.reach, steps);
      else if (E.attack === 1) {
        for (let i = 0; i < 3; i++) {
          const d = ENEMY.bossSlamStart + i * ENEMY.bossSlamSpacing;
          tele(pos.x + sin * d, pos.z + cos * d, TAU, ENEMY.bossSlamRadius, steps + i * ENEMY.bossSlamGap);
        }
      } else tele(pos.x, pos.z, TAU, ENEMY.bossSummonRadius, steps);
      break;
  }
}

/** Directions of the bolts a Foundry Smelter fires while facing `angle`. */
function smelterLanes(angle: number): number[] {
  const mech = ACT2_ENEMY_ROSTER.foundry_smelter.mechanic;
  if (mech.kind !== 'thermal_crucible' || mech.projectileCount < 2) return [angle];
  const { projectileCount: count, projectileSpreadRad: spread } = mech;
  return Array.from({ length: count }, (_, k) => angle + (k / (count - 1) - 0.5) * spread);
}

function inArc(
  px: number,
  pz: number,
  pr: number,
  x: number,
  z: number,
  angle: number,
  arc: number,
  reach: number,
) {
  const dx = px - x;
  const dz = pz - z;
  const d = Math.hypot(dx, dz);
  if (d > reach + pr) return false;
  if (arc >= TAU || d < 1e-6) return true;
  return Math.abs(angleDiff(Math.atan2(dx, dz), angle)) <= arc / 2 + Math.asin(Math.min(1, pr / d));
}

function spawnEnemyProjectile(
  sim: SimInternal,
  kind: 'zap' | 'canister',
  from: Entity,
  x: number,
  z: number,
  angle: number,
  damage: number,
  tx: number,
  tz: number,
  speedOverride?: number,
  radiusOverride?: number,
  ttlOverride?: number,
): void {
  const speed = kind === 'zap' ? (speedOverride ?? ENEMY.zapSpeed) : 0;
  const ttl =
    ttlOverride ?? (kind === 'zap' ? Math.ceil((ENEMY_STATS.drone.reach / speed) * 60) : ENEMY.canisterSteps);
  const projRadius = radiusOverride ?? (kind === 'zap' ? 0.25 : 0.3);
  const e = sim.world.spawn(
    Projectile({ kind, fromPlayer: false, damage, ttl, radius: projRadius, crit: false }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Velocity({ x: Math.sin(angle) * speed, z: Math.cos(angle) * speed }),
    Facing({ angle, prev: angle }),
  );
  sim.projExtra.set(e, {
    pierce: 0,
    hits: [],
    knockback: 0.3,
    stagger: 0,
    sx: x,
    sz: z,
    tx,
    tz,
    total: ttl,
    source: from as number,
    level: enemyFightLevel(sim, from),
  });
}

function hitPlayerFromEnemy(
  sim: SimInternal,
  source: Entity,
  dmg: number,
  fromX: number,
  fromZ: number,
  knockback: number,
  live: EnemyLiveState | undefined,
): void {
  if (!hurtPlayer(sim, dmg, fromX, fromZ, knockback, source)) return;
  if (!live || live.affixes.length === 0) return;
  for (const id of live.affixes) {
    const ailment = ENEMY_AFFIX_POOL[id].ailment;
    if (ailment) applyAilmentBuildup(sim, ailment, 25, id);
  }
}

/** Raw damage of one enemy attack before the player's defences. */
function attackDamage(
  E: EnemyRec,
  ex: EnemyExtra,
  live: EnemyLiveState | undefined,
  arch: string | undefined,
): number {
  const base = isAct2EnemyKind(arch)
    ? ACT2_ENEMY_ROSTER[arch].damage *
      levelMult(live?.spawnLevel ?? E.level) *
      (E.elite ? ENEMY.eliteDamage : 1)
    : enemyDamage(E.kind, E.level, E.elite);
  return base * (live?.affixDamageMult ?? 1) * ex.floorDamage;
}

/** A lunging body hits only a player who stands inside the marker of the lunge. */
function lungeHits(
  player: Target,
  pos: { x: number; z: number },
  fac: { angle: number },
  ex: EnemyExtra,
  S: EnemyStats,
): boolean {
  return (
    Math.hypot(player.x - pos.x, player.z - pos.z) <= ENEMY.lungeHitRadius + player.r &&
    inArc(player.x, player.z, player.r, ex.tx, ex.tz, fac.angle, S.arc, S.reach)
  );
}

/** Strike effects of a step in the strike state. */
function strikeStep(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  pos: { x: number; z: number },
  fac: { angle: number },
  radius: number,
  player: Target | null,
): void {
  const live = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  const arch = live?.archetypeId ?? s2Meta?.archetypeId;
  const dmg = attackDamage(E, ex, live, arch);
  const first = E.stateSteps === 0;
  const sin = Math.sin(fac.angle);
  const cos = Math.cos(fac.angle);

  if (arch === 'foundry_smelter') {
    if (first) {
      const def = ACT2_ENEMY_ROSTER.foundry_smelter;
      const mech = def.mechanic;
      const ttl = Math.ceil((def.attackRange / Math.max(1, def.projectileSpeed)) * 60);
      const boltDmg = Math.max(1, Math.round(dmg * 0.55));
      for (const lane of smelterLanes(fac.angle)) {
        spawnEnemyProjectile(
          sim,
          'zap',
          e,
          pos.x + Math.sin(lane) * radius,
          pos.z + Math.cos(lane) * radius,
          lane,
          boltDmg,
          ex.tx,
          ex.tz,
          def.projectileSpeed,
          def.projectileRadius,
          ttl,
        );
      }
      const heatMap = getSmelterHeatMap(sim.world);
      const heat = heatMap.get(e) ?? 0;
      if (mech.kind === 'thermal_crucible' && heat >= mech.heatDischargeThreshold) {
        heatMap.set(e, 0);
        if (player && Math.hypot(player.x - pos.x, player.z - pos.z) <= 4.5 + player.r) {
          applyAilmentBuildup(sim, 'burn', mech.hitBurnBuildup, 'foundry_smelter');
        }
      }
      emit(sim, {
        type: 'enemy_ability',
        archetype: 'foundry_smelter',
        action: 'crucible',
        x: pos.x,
        z: pos.z,
        tx: ex.tx,
        tz: ex.tz,
      });
      emit(sim, {
        type: 'attack',
        kind: E.kind,
        archetype: 'foundry_smelter',
        x: pos.x,
        z: pos.z,
      });
    }
    return;
  }

  if (arch === 'ferrofluid_hound') {
    const def = ACT2_ENEMY_ROSTER.ferrofluid_hound;
    const mech = def.mechanic;
    const speedMult = mech.kind === 'ferrofluid_lunge' ? mech.lungeSpeedMult : 2.35;
    const lungeStep = def.speed * speedMult * STEP_S;
    if (first) {
      emit(sim, {
        type: 'enemy_ability',
        archetype: 'ferrofluid_hound',
        action: 'lunge',
        x: pos.x,
        z: pos.z,
        tx: player?.x,
        tz: player?.z,
      });
    }
    moveCircle(sim.nav, pos, sin * lungeStep, cos * lungeStep, radius);
    if (!ex.struck && player && lungeHits(player, pos, fac, ex, S)) {
      ex.struck = true;
      hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, def.knockback, live);
    }
    return;
  }

  if (arch === 'sodium_arc_drone') {
    if (first) {
      const def = ACT2_ENEMY_ROSTER.sodium_arc_drone;
      const mech = def.mechanic;
      const ttl = Math.ceil((def.attackRange / Math.max(1, def.projectileSpeed)) * 60);
      spawnEnemyProjectile(
        sim,
        'zap',
        e,
        pos.x + sin * radius,
        pos.z + cos * radius,
        fac.angle,
        dmg,
        0,
        0,
        def.projectileSpeed,
        def.projectileRadius,
        ttl,
      );
      if ((live?.arcChainCooldownSteps ?? 0) <= 0) {
        const chainRadius = mech.kind === 'sodium_arc' ? mech.arcChainRadius : 3.4;
        const shockAmt = mech.kind === 'sodium_arc' ? mech.shockBuildupPerHit : 20;
        if (live) live.arcChainCooldownSteps = def.attackCooldown;
        emit(sim, {
          type: 'enemy_ability',
          archetype: 'sodium_arc_drone',
          action: 'chain_arc',
          x: pos.x,
          z: pos.z,
          tx: player?.x,
          tz: player?.z,
        });
        emit(sim, { type: 'static', x: pos.x, z: pos.z, radius: chainRadius });
        if (player && Math.hypot(player.x - pos.x, player.z - pos.z) <= chainRadius + player.r) {
          applyAilmentBuildup(sim, 'shock', shockAmt, 'sodium_arc_drone');
        }
      }
      emit(sim, {
        type: 'attack',
        kind: E.kind,
        archetype: 'sodium_arc_drone',
        x: pos.x,
        z: pos.z,
      });
    }
    return;
  }

  if (arch === 'slag_brute') {
    if (first) {
      const def = ACT2_ENEMY_ROSTER.slag_brute;
      const mech = def.mechanic;
      const slamRadius = mech.kind === 'slag_slam' ? mech.slamRadius : S.reach;
      const slamDamageMult = mech.kind === 'slag_slam' ? mech.slamDamageMult : 1.35;
      const shredDuration = mech.kind === 'slag_slam' ? mech.hazardDurationSteps : 180;
      emit(sim, {
        type: 'enemy_ability',
        archetype: 'slag_brute',
        action: 'armor_slam',
        x: pos.x,
        z: pos.z,
        tx: ex.tx,
        tz: ex.tz,
      });
      paintAt(sim, ex.tx, ex.tz);
      if (player && Math.hypot(player.x - ex.tx, player.z - ex.tz) <= slamRadius + player.r) {
        hitPlayerFromEnemy(sim, e, dmg * slamDamageMult, ex.tx, ex.tz, def.knockback, live);
        applyPlayerArmorShred(sim, shredDuration);
      }
    }
    return;
  }

  switch (S.shape) {
    case 'arc':
      if (first && player && inArc(player.x, player.z, player.r, pos.x, pos.z, fac.angle, S.arc, S.reach)) {
        hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live);
      }
      break;
    case 'slam':
      if (first && player && Math.hypot(player.x - ex.tx, player.z - ex.tz) <= S.reach + player.r) {
        hitPlayerFromEnemy(sim, e, dmg, ex.tx, ex.tz, S.knockback, live);
      }
      break;
    case 'lunge': {
      const step = ENEMY.lungeDistance / S.active;
      moveCircle(sim.nav, pos, sin * step, cos * step, radius);
      if (!ex.struck && player && lungeHits(player, pos, fac, ex, S)) {
        ex.struck = true;
        hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live);
      }
      break;
    }
    case 'canister':
      if (first) spawnEnemyProjectile(sim, 'canister', e, pos.x, pos.z, fac.angle, dmg, ex.tx, ex.tz);
      break;
    case 'zap':
      if (first)
        spawnEnemyProjectile(sim, 'zap', e, pos.x + sin * radius, pos.z + cos * radius, fac.angle, dmg, 0, 0);
      break;
    case 'boss':
      if (E.attack === 0) {
        if (first && player && inArc(player.x, player.z, player.r, pos.x, pos.z, fac.angle, S.arc, S.reach)) {
          hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live);
        }
      } else if (E.attack === 1) {
        if (E.stateSteps % ENEMY.bossSlamGap === 0) {
          const i = E.stateSteps / ENEMY.bossSlamGap;
          if (i < 3 && player) {
            const d = ENEMY.bossSlamStart + i * ENEMY.bossSlamSpacing;
            const cx = pos.x + sin * d;
            const cz = pos.z + cos * d;
            if (Math.hypot(player.x - cx, player.z - cz) <= ENEMY.bossSlamRadius + player.r) {
              hitPlayerFromEnemy(sim, e, dmg, cx, cz, S.knockback, live);
            }
          }
        }
      } else if (first) {
        emit(sim, { type: 'bark', ...BARKS.summon });
        for (let i = 0; i < ENEMY.bossSummonCount; i++) {
          const a = fac.angle + (i / ENEMY.bossSummonCount) * TAU;
          const p = { x: pos.x, z: pos.z };
          moveCircle(
            sim.nav,
            p,
            Math.sin(a) * ENEMY.bossSummonRadius,
            Math.cos(a) * ENEMY.bossSummonRadius,
            0.4,
          );
          const add = spawnEnemy(sim, 'standin', p.x, p.z, {
            pack: E.pack,
            elite: false,
            level: E.level,
            awake: true,
            angle: a,
          });
          must(sim.enemyExtra.get(add)).bossAdd = true;
        }
        initializeLiveEnemies(sim, false);
      }
      break;
  }
}

/**
 * A strike can freeze its own source (Missed Mark: hurtPlayer sets `frozen` on the stored record).
 * The loop holds a local copy of the Enemy record and writes it back at the end of the step, so
 * take the freeze over into that copy or the write-back would erase it. Returns true when frozen.
 */
function adoptFreeze(e: Entity, E: EnemyRec): boolean {
  if (E.state === 'frozen') return true;
  const stored = must(e.get(Enemy));
  if (stored.state !== 'frozen') return false;
  E.state = 'frozen';
  E.stateSteps = 0;
  return true;
}

/** Wake checks, enemy state machines, movement and separation. */
/** Share of its speed at which an enemy circles while it waits for its turn to attack. */
const HELD_STRAFE = 0.5;
const marked = new MarkedAttacks();

/** Who an enemy at `pos` is after: the nearest decoy in aggro range, else the player. */
function targetFrom(pos: { x: number; z: number }, player: Target | null, decoys: readonly Target[]) {
  let target = player;
  if (!player) return target;
  let best: number = DODGE.decoyAggroRange;
  for (const d of decoys) {
    const dd = Math.hypot(d.x - pos.x, d.z - pos.z);
    if (dd >= best) continue;
    best = dd;
    target = d;
  }
  return target;
}

/** Distance at which an enemy starts its attack. */
const attackReach = (S: EnemyStats, target: Target, radius: number) =>
  S.keepMax > 0 ? S.engage : S.engage + target.r + radius * 0.5;

/** Counts the marked attacks that run and picks the enemy that may start the next one. */
function prepareMarkedAttacks(
  sim: SimInternal,
  list: readonly Entity[],
  n: number,
  player: Target | null,
  decoys: readonly Target[],
  tick: number,
): void {
  marked.begin(sim.world, tick, getActiveLiveBossTelegraphs(sim.world).length);
  if (!player) return;
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const E = must(e.get(Enemy));
    if (!E.awake) continue;
    const running = E.state === 'windup' || E.state === 'strike';
    if (!running && (E.state !== 'chase' || E.attackCooldown > 1)) continue;
    const pos = must(e.get(Position));
    const live = getEnemyLiveState(sim.world, e);
    const S = resolveEffectiveEnemyStats(E, live, sim.sector2EntityMeta?.[e as number]?.archetypeId);
    if (running) {
      const near = Math.max(MARKED_ATTACK_RANGE, S.reach);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) <= near) marked.addRunning();
      continue;
    }
    // bosses and their adds start without asking
    if (E.kind === 'understudy' || sim.enemyExtra.get(e)?.bossAdd) continue;
    const target = targetFrom(pos, player, decoys);
    if (!target) continue;
    const dist = Math.hypot(target.x - pos.x, target.z - pos.z);
    if (dist > attackReach(S, target, must(e.get(Body)).radius)) continue;
    if (dist < 1.5 || lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z))
      marked.offer(e as number, E.elite, sim.enemyExtra.get(e)?.held ?? 0);
  }
}

/** Death explosions whose warning is over. */
function stepDeathBlasts(sim: SimInternal): void {
  for (const b of takeDueDeathBlasts(sim)) {
    const { x, z, radius } = b;
    const archetype = b.archetype ? { archetype: b.archetype } : {};
    emit(sim, { type: 'affix', affix: 'volatile', ...archetype, x, z });
    emit(sim, { type: 'explosion', x, z, radius });
    const at = sim.player?.get(Position);
    if (!at || Math.hypot(at.x - x, at.z - z) > radius + (sim.player?.get(Body)?.radius ?? 0.4)) continue;
    const opts = { attackerLevel: b.level, warnSteps: DEATH_BLAST_WARN_STEPS };
    if (!hurtPlayer(sim, b.damage, x, z, 1.5, null, opts)) continue;
    const ailment = ACT2_AFFIX_DEFS.volatile.ailment;
    if (ailment) applyAilmentBuildup(sim, 'burn', ailment.hitBuildup, 'volatile');
  }
}

export function enemyStep(sim: SimInternal): void {
  initializeLiveEnemies(sim, false);
  stepPlayerArmorShred(sim);

  const world = sim.world;
  const heatMap = smelterHeatByWorld.get(world);
  if (heatMap && heatMap.size > 0) {
    for (const ent of heatMap.keys()) {
      if (!world.has(ent) || !ent.has(Enemy)) {
        heatMap.delete(ent);
      }
    }
  }
  const pe = sim.player;
  const r = run(world);
  const pp = pe ? must(pe.get(Position)) : null;
  const P = pe ? must(pe.get(Player)) : null;
  const alive = !!pp && !!P && r.flow === 'playing' && P.state !== 'dead';
  const player: Target | null = alive && pe && pp ? { x: pp.x, z: pp.z, r: must(pe.get(Body)).radius } : null;
  const dodging = P?.state === 'dodge';

  // Spawn any Sector 2 boss phase-transition adds queued by bossChoreography.
  const addSpawns = drainPendingBossAddSpawns(world);
  if (addSpawns.length > 0) {
    const baseKindMap: Record<Act2EnemyKind, Exclude<EnemyKind, 'understudy'>> = {
      foundry_smelter: 'heretic',
      ferrofluid_hound: 'runner',
      sodium_arc_drone: 'drone',
      slag_brute: 'enforcer',
    };
    const currentEnemyCount = world.query(Enemy).length;
    if (currentEnemyCount < 60) {
      for (const req of addSpawns) {
        const baseKind = baseKindMap[req.addKind];
        for (let k = 0; k < req.count; k++) {
          const angle = (k / Math.max(1, req.count)) * TAU;
          const p = { x: req.originX, z: req.originZ };
          moveCircle(sim.nav, p, Math.sin(angle) * 2.6, Math.cos(angle) * 2.6, 0.45);
          const addEntity = spawnEnemy(sim, baseKind, p.x, p.z, {
            pack: 9999,
            elite: false,
            level: req.level,
            awake: true,
            angle,
          });
          must(sim.enemyExtra.get(addEntity)).bossAdd = true;
          sim.sector2EntityMeta ??= {};
          sim.sector2EntityMeta[addEntity as number] = {
            entity: addEntity as number,
            zoneId: req.zoneId,
            archetypeId: req.addKind,
            isBoss: false,
            isCapstone: false,
            affixes: [],
            act2Affixes: [],
            spawnLevel: req.level,
          };
        }
      }
      initializeLiveEnemies(sim, false);
    }
  }

  // Apply active Sector 2 boss attack hits & magnetic vortex pulls from bossChoreography.
  const bossEffects = drainPendingBossAttackEffects(world);
  if (bossEffects.length > 0 && player && pe && pp) {
    const bossEntities = new Map<number, Entity>();
    for (const be of world.query(Enemy)) {
      bossEntities.set(be as number, be);
    }
    for (const fx of bossEffects) {
      const bossEnt = bossEntities.get(fx.bossEntity) ?? null;
      if (fx.isVortexPull) {
        const dx = fx.attack.originX - pp.x;
        const dz = fx.attack.originZ - pp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.8 && dist <= fx.attack.rangeMeters + player.r) {
          moveCircle(sim.nav, pp, (dx / dist) * 0.09, (dz / dist) * 0.09, player.r);
          pe.set(Position, pp);
          player.x = pp.x;
          player.z = pp.z;
        }
      }
      if (fx.firstActiveStep && isPointInBossAttack(fx.attack, player.x, player.z, player.r)) {
        const { originX, originZ, windupTicks } = fx.attack;
        const opts = { warnSteps: windupTicks };
        if (hurtPlayer(sim, fx.damage, originX, originZ, fx.knockbackMeters, bossEnt, opts)) {
          if (fx.ailment) {
            applyAilmentBuildup(sim, fx.ailment, 22, fx.capstonePattern);
          }
        }
      }
    }
  }

  stepDeathBlasts(sim);

  // Wake: player within range and in sight of any sleeping member.
  if (player) {
    const R2 = ENEMY.wakeRange * ENEMY.wakeRange;
    for (const e of world.query(Enemy, Position)) {
      const E = must(e.get(Enemy));
      if (E.awake) continue;
      const p = must(e.get(Position));
      const d2 = (p.x - player.x) ** 2 + (p.z - player.z) ** 2;
      if (d2 <= R2 && lineOfSight(sim.nav, sim.level, p.x, p.z, player.x, player.z)) wakePack(sim, E.pack);
    }
  }

  const decoys: Target[] = [];
  for (const e of world.query(Decoy, Position)) {
    const p = must(e.get(Position));
    decoys.push({ x: p.x, z: p.z, r: 0.4 });
  }

  const list = world.query(Enemy, Position, Velocity, Body, Facing);
  const n = list.length;
  ensure(n);
  const tick = must(world.get(Clock)).tick;
  tacticsBegin(sim, list, n);
  prepareMarkedAttacks(sim, list, n, player, decoys, tick);

  // Prepare and step sleeping room_pack groups cleanly via enemyRoaming.ts.
  const roomPackGroups = new Map<
    number,
    { entity: Entity; entry: Extract<RoamingEntry, { kind: 'room_pack' }> }[]
  >();
  const roomPackResults = new Map<Entity, RoomPackMemberState>();
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const E = must(e.get(Enemy));
    if (E.awake || E.state === 'dead') continue;
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    const pos = must(e.get(Position));
    const fac = must(e.get(Facing));
    const entry = ensureRoamingEntry(sim, e, E, ENEMY_STATS[E.kind], ex, pos, fac);
    if (entry.kind === 'room_pack') {
      entry.state = { ...entry.state, position: { x: pos.x, z: pos.z } };
      let group = roomPackGroups.get(E.pack);
      if (!group) {
        group = [];
        roomPackGroups.set(E.pack, group);
      }
      group.push({ entity: e, entry });
    }
  }
  for (const group of roomPackGroups.values()) {
    const stepped = stepRoomPack(
      group.map((g) => g.entry.state),
      { playerPos: null },
      STEP_S,
    );
    for (let k = 0; k < group.length; k++) {
      const g = group[k];
      const st = stepped[k];
      if (!g || !st) continue;
      g.entry.state = st;
      roomPackResults.set(g.entity, st);
    }
  }

  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const E = must(e.get(Enemy));
    const pos = must(e.get(Position));
    const radius = must(e.get(Body)).radius;
    xs[i] = pos.x;
    zs[i] = pos.z;
    rs[i] = radius;
    const S = resolveEffectiveEnemyStats(
      E,
      getEnemyLiveState(world, e),
      sim.sector2EntityMeta?.[e as number]?.archetypeId,
    );
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    const vel = must(e.get(Velocity));
    const fac = must(e.get(Facing));
    const rawLive = getEnemyLiveState(world, e);
    const live = rawLive ? syncSector2LiveMeta(sim, e, rawLive) : undefined;
    const s2Meta = sim.sector2EntityMeta?.[e as number];
    const archetypeId = live?.archetypeId ?? s2Meta?.archetypeId;

    let wantX = 0;
    let wantZ = 0;
    let speedMul = live?.affixSpeedMult ?? 1;
    let faceTarget = false;
    let roamingHeading: number | null = null;
    let dx = 0;
    let dz = 0;
    let target: Target | null = null;

    if (!E.awake) {
      if (E.state !== 'dead') {
        const entry = ensureRoamingEntry(sim, e, E, S, ex, pos, fac);
        if (entry.kind === 'fixed_post') {
          entry.state = { ...entry.state, position: { x: pos.x, z: pos.z } };
          const res = stepFixedPost(entry.state, { target: null }, STEP_S);
          entry.state = res.state;
          wantX = res.wishVelocity.x / Math.max(0.1, S.speed);
          wantZ = res.wishVelocity.z / Math.max(0.1, S.speed);
          roamingHeading = roamingHeadingToFacing(res.heading);
        } else if (entry.kind === 'small_corridor') {
          entry.state = { ...entry.state, position: { x: pos.x, z: pos.z } };
          const res = stepSmallCorridor(entry.state, STEP_S);
          entry.state = res.state;
          wantX = res.wishVelocity.x / Math.max(0.1, S.speed);
          wantZ = res.wishVelocity.z / Math.max(0.1, S.speed);
          roamingHeading = roamingHeadingToFacing(res.heading);
        } else {
          const st = roomPackResults.get(e) ?? entry.state;
          wantX = st.velocity.x / Math.max(0.1, S.speed);
          wantZ = st.velocity.z / Math.max(0.1, S.speed);
          roamingHeading = roamingHeadingToFacing(st.heading);
        }
        const wishLen = Math.hypot(wantX, wantZ);
        if (wishLen > 1) {
          wantX /= wishLen;
          wantZ /= wishLen;
        }
        if (entry.entrySafe && (wantX !== 0 || wantZ !== 0)) {
          const sx = pos.x - sim.level.start.x;
          const sz = pos.z - sim.level.start.z;
          const sd = Math.hypot(sx, sz);
          if (sd <= ROAMING_TUNING.entrySafeBufferM + 0.5 && sd > 1e-5) {
            const nx = sx / sd;
            const nz = sz / sd;
            const inward = wantX * -nx + wantZ * -nz;
            if (inward > 0) {
              wantX += nx * inward;
              wantZ += nz * inward;
            }
          }
        }
        // Only move/rotate if actively patrolling or scanning.
        if (wantX === 0 && wantZ === 0 && vel.x === 0 && vel.z === 0 && roamingHeading === null) {
          continue;
        }
      } else {
        continue;
      }
    } else {
      E.stateSteps++;
      if (E.attackCooldown > 0) E.attackCooldown--;
      if (live) {
        if ((live.arcChainCooldownSteps ?? 0) > 0)
          live.arcChainCooldownSteps = (live.arcChainCooldownSteps ?? 1) - 1;
        if ((live.regenCooldownSteps ?? 0) > 0) {
          live.regenCooldownSteps = (live.regenCooldownSteps ?? 1) - 1;
        } else if (
          archetypeId === 'ferrofluid_hound' &&
          ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
        ) {
          const mech = ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic;
          live.ferroArmor = Math.min(
            mech.ferroArmorMax,
            (live.ferroArmor ?? 0) + mech.ferroArmorRegenPerStep,
          );
          const h = e.get(Health);
          if (h && h.hp > 0 && h.hp < h.max) {
            h.hp = Math.min(h.max, h.hp + mech.ferroArmorRegenPerStep);
            e.set(Health, h);
          }
        }

        if (
          archetypeId === 'foundry_smelter' &&
          ACT2_ENEMY_ROSTER.foundry_smelter.mechanic.kind === 'thermal_crucible'
        ) {
          const mech = ACT2_ENEMY_ROSTER.foundry_smelter.mechanic;
          const worldHeatMap = getSmelterHeatMap(world);
          const prevHeat = worldHeatMap.get(e) ?? 0;
          const pDist = player ? Math.hypot(player.x - pos.x, player.z - pos.z) : Number.POSITIVE_INFINITY;
          if (pDist <= ACT2_ENEMY_ROSTER.foundry_smelter.attackRange) {
            worldHeatMap.set(e, Math.min(mech.heatCapacity, prevHeat + mech.heatPerStepInRange));
            if (pDist <= SMELTER_AURA_RADIUS) {
              applyAilmentBuildup(sim, 'burn', 0.45, 'foundry_smelter_aura');
            }
          } else {
            worldHeatMap.set(e, Math.max(0, prevHeat - mech.heatDecayPerStep));
          }
        }

        if (live.act2Affixes && live.act2Affixes.length > 0) {
          if (live.act2Affixes.includes('shielded') && (live.maxShieldPool ?? 0) > 0) {
            if ((live.shieldRegenDelaySteps ?? 0) > 0) {
              live.shieldRegenDelaySteps = (live.shieldRegenDelaySteps ?? 1) - 1;
            } else if ((live.shieldPool ?? 0) < (live.maxShieldPool ?? 0)) {
              live.shieldPool = Math.min(
                live.maxShieldPool ?? 0,
                (live.shieldPool ?? 0) + ACT2_AFFIX_DEFS.shielded.shieldRegenPerStep,
              );
            }
          }
          if (live.act2Affixes.includes('ferrofluid_surge') && player && pe && pp) {
            const def = ACT2_AFFIX_DEFS.ferrofluid_surge;
            const ddx = pos.x - pp.x;
            const ddz = pos.z - pp.z;
            const pDist = Math.hypot(ddx, ddz);
            if (pDist > 0.7 && pDist <= def.magneticPullRadius + player.r) {
              const pull = def.magneticPullStrength * STEP_S;
              moveCircle(sim.nav, pp, (ddx / pDist) * pull, (ddz / pDist) * pull, player.r);
              pe.set(Position, pp);
              player.x = pp.x;
              player.z = pp.z;
              if ((tick + ((e as number) & 15)) % 30 === 0) {
                emit(sim, {
                  type: 'affix',
                  affix: 'ferrofluid_surge',
                  ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
                  x: pos.x,
                  z: pos.z,
                });
              }
            }
          }
          if (live.act2Affixes.includes('thermal_crucible') && player) {
            const def = ACT2_AFFIX_DEFS.thermal_crucible;
            if (def.ailment && Math.hypot(player.x - pos.x, player.z - pos.z) <= def.ailment.proximityRange) {
              applyAilmentBuildup(sim, 'burn', def.ailment.proximityBuildupPerStep, 'thermal_crucible');
              if ((tick + ((e as number) & 15)) % 30 === 0) {
                emit(sim, {
                  type: 'affix',
                  affix: 'thermal_crucible',
                  ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
                  x: pos.x,
                  z: pos.z,
                });
              }
            }
          }
          if (live.act2Affixes.includes('volatile') && player) {
            const def = ACT2_AFFIX_DEFS.volatile;
            if (def.ailment && Math.hypot(player.x - pos.x, player.z - pos.z) <= def.ailment.proximityRange) {
              applyAilmentBuildup(sim, 'burn', def.ailment.proximityBuildupPerStep, 'volatile');
            }
          }
          if (
            live.act2Affixes.includes('phased') &&
            isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, tick) &&
            tick % 60 === 0
          ) {
            emit(sim, {
              type: 'affix',
              affix: 'phased',
              ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
              x: pos.x,
              z: pos.z,
            });
          }
        }
      }

      target = targetFrom(pos, player, decoys);
      dx = target ? target.x - pos.x : 0;
      dz = target ? target.z - pos.z : 0;
      const dist = Math.hypot(dx, dz);

      // Tactical intent from the Sutra rule tree, cached and re-evaluated on a staggered cadence.
      let tactic: TacticRec | null = null;
      if (player && target && E.state !== 'dead') {
        const range = S.keepMax > 0 ? S.engage : S.engage + target.r + radius * 0.5;
        tactic = tacticsIntent(e, i, E, pos, dist, range, tick);
      }

      if (!player && E.state !== 'frozen' && E.state !== 'stagger') {
        if (E.state !== 'idle') {
          E.state = 'idle';
          E.stateSteps = 0;
        }
      }

      switch (E.state) {
        case 'frozen':
          if (E.stateSteps >= ENEMY.frozenSteps) {
            E.state = 'chase';
            E.stateSteps = 0;
          }
          break;
        case 'stagger':
          if (E.stateSteps >= ENEMY.staggerSteps) {
            E.state = 'chase';
            E.stateSteps = 0;
          }
          break;
        case 'idle':
          if (ex.pause > 0) ex.pause--;
          if (player && ex.pause === 0) {
            E.state = 'chase';
            E.stateSteps = 0;
          }
          break;
        case 'chase': {
          if (!target) break;
          const isS2Boss =
            E.kind === 'understudy' &&
            Boolean(s2Meta?.isBoss || (archetypeId && archetypeId !== 'understudy'));
          if (E.kind === 'understudy') {
            if (dist <= ENEMY.leash) ex.leashArmed = true;
            else if (ex.leashArmed) {
              ex.leashArmed = false;
              ex.pause = ENEMY.leashPause;
              E.state = 'idle';
              E.stateSteps = 0;
              if (!isS2Boss) emit(sim, { type: 'bark', ...BARKS.leash });
              break;
            }
            if (!isS2Boss) {
              const h = must(e.get(Health));
              const at = ENEMY.bossSummonAt[ex.summons];
              if (at !== undefined && h.hp / h.max <= at) {
                ex.summons++;
                ex.summonPending = true;
              }
            }
          }
          const los = dist < 16 && lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z);
          const reach = attackReach(S, target, radius);
          const ready = !isS2Boss && E.attackCooldown === 0 && dist <= reach && (los || dist < 1.5);
          if (ready && marked.take(e as number, E.kind === 'understudy' || ex.bossAdd === true)) {
            ex.held = 0;
            beginWindup(sim, e, E, S, ex, pos, fac, target);
            break;
          }
          if (ready) ex.held = (ex.held ?? 0) + 1;
          // Where it goes: Yuka steering for the cached intent (seek / arrive / flee / separation).
          if (tactic) {
            // Stand-ins close to body-contact distance (target.r + radius) rather than holding at 0.8 * reach.
            const steerReach = E.kind === 'standin' ? (target.r + radius) / 0.8 : reach;
            steerChase(sim, e, i, E, S, ex, tactic, pos, target, dist, los, steerReach, target === player);
            wantX = steerOut.x;
            wantZ = steerOut.z;
            speedMul *= steerOut.speed;
            faceTarget = steerOut.face;
          }
          // Waiting for its turn, it circles the target instead of standing still.
          if (ready && wantX === 0 && wantZ === 0 && dist > 1e-6) {
            const turn = E.pack & 1 ? HELD_STRAFE : -HELD_STRAFE;
            wantX = (-dz / dist) * turn;
            wantZ = (dx / dist) * turn;
            faceTarget = true;
          }
          break;
        }
        case 'windup':
          if (E.stateSteps >= (ex.warn ?? phaseSteps(E, S).windup)) {
            E.state = 'strike';
            E.stateSteps = 0;
            strikeStep(sim, e, E, S, ex, pos, fac, radius, player);
            adoptFreeze(e, E);
          }
          break;
        case 'strike':
          strikeStep(sim, e, E, S, ex, pos, fac, radius, player);
          if (adoptFreeze(e, E)) break;
          if (E.stateSteps >= phaseSteps(E, S).active - 1) {
            E.state = 'recover';
            E.stateSteps = 0;
          }
          break;
        case 'recover':
          if (E.kind === 'runner' && target && dist > 1e-6) {
            wantX = (-dx / dist) * 0.6;
            wantZ = (-dz / dist) * 0.6;
            faceTarget = true;
          }
          if (E.stateSteps >= phaseSteps(E, S).recover) {
            E.state = 'chase';
            E.stateSteps = 0;
            E.attackCooldown = S.cooldown;
          }
          break;
        case 'dead':
          break;
      }
    }

    // Logarithmic inertia locomotion with surface traction and wall-tangent gliding.
    const cell = cellAt(sim.nav, pos.x, pos.z);
    const surface = cell >= 0 ? (sim.level.surface[cell] ?? Surface.CONCRETE) : Surface.CONCRETE;
    const paint = S.flying ? 0 : paintAt(sim, pos.x, pos.z);
    const profile = inertiaProfileFor(E.kind, radius);
    const baseTraction = resolveEnemySurfaceTraction(profile, surface, paint);
    const traction =
      paint === Paint.OCHRE ? { ...baseTraction, speedMult: PAINT_RULES.ochreSlow } : baseTraction;

    if (
      E.state === 'windup' ||
      E.state === 'frozen' ||
      E.state === 'stagger' ||
      E.state === 'strike' ||
      (E.kind === 'understudy' && isBossInvulnerable(world, e))
    ) {
      wantX = 0;
      wantZ = 0;
      vel.x *= 0.5;
      vel.z *= 0.5;
    }

    const ox = pos.x;
    const oz = pos.z;
    const moveRes = stepEnemyHexMove(
      pos.x,
      pos.z,
      vel.x,
      vel.z,
      wantX,
      wantZ,
      profile,
      sim.nav,
      traction,
      STEP_S,
      S.speed * speedMul,
    );
    pos.x = moveRes.x;
    pos.z = moveRes.z;
    vel.x = moveRes.vx;
    vel.z = moveRes.vz;
    const moved = Math.hypot(pos.x - ox, pos.z - oz);
    E.speed = moved / STEP_S;
    if (
      archetypeId &&
      archetypeId !== 'understudy' &&
      E.awake &&
      E.speed > 0.4 &&
      (tick + ((e as number) & 15)) % 24 === 0
    ) {
      emit(sim, {
        type: 'move',
        kind: E.kind,
        archetype: archetypeId,
        x: pos.x,
        z: pos.z,
      });
    }

    const turn = ENEMY.turnRate * (paint === Paint.CYAN ? ENEMY.cyanTurn : 1);
    if (!E.awake && roamingHeading !== null) {
      fac.angle = turnToward(fac.angle, roamingHeading, turn * 0.35);
    } else if (E.state === 'chase' || E.state === 'recover') {
      if (faceTarget && target) fac.angle = turnToward(fac.angle, Math.atan2(dx, dz), turn);
      else if (E.speed > 0.3) fac.angle = turnToward(fac.angle, Math.atan2(vel.x, vel.z), turn);
    }
    xs[i] = pos.x;
    zs[i] = pos.z;
    e.set(Enemy, E);
    e.set(Position, pos);
    e.set(Velocity, vel);
    e.set(Facing, fac);
  }

  separate(sim, list, n, player && !dodging ? player : null);
}

/** Pushes overlapping bodies apart (spatial hash, linear in the number of bodies). */
function separate(sim: SimInternal, list: readonly Entity[], n: number, player: Target | null): void {
  const gw = Math.ceil(sim.nav.w / SEP_CELL) + 1;
  const gh = Math.ceil(sim.nav.h / SEP_CELL) + 1;
  if (head.length !== gw * gh) head = new Int32Array(gw * gh);
  head.fill(-1);
  const cellOf = (x: number, z: number) => {
    const cx = Math.min(gw - 1, Math.max(0, Math.floor(x / SEP_CELL)));
    const cz = Math.min(gh - 1, Math.max(0, Math.floor(z / SEP_CELL)));
    return cz * gw + cx;
  };
  for (let i = 0; i < n; i++) {
    pushX[i] = 0;
    pushZ[i] = 0;
    const c = cellOf(xs[i] as number, zs[i] as number);
    next[i] = head[c] as number;
    head[c] = i;
  }
  for (let i = 0; i < n; i++) {
    const x = xs[i] as number;
    const z = zs[i] as number;
    const ri = rs[i] as number;
    const cx = Math.min(gw - 1, Math.max(0, Math.floor(x / SEP_CELL)));
    const cz = Math.min(gh - 1, Math.max(0, Math.floor(z / SEP_CELL)));
    for (let oz = -1; oz <= 1; oz++) {
      const zz = cz + oz;
      if (zz < 0 || zz >= gh) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const xx = cx + ox;
        if (xx < 0 || xx >= gw) continue;
        for (let j = head[zz * gw + xx] as number; j !== -1; j = next[j] as number) {
          if (j <= i) continue;
          const rj = rs[j] as number;
          const ddx = (xs[j] as number) - x;
          const ddz = (zs[j] as number) - z;
          const min = ri + rj;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 >= min * min) continue;
          let d = Math.sqrt(d2);
          let ux = ddx;
          let uz = ddz;
          if (d < 1e-6) {
            // Same spot: split along a fixed direction by index.
            ux = j % 2 === 0 ? 1 : -1;
            uz = 0;
            d = 1;
          }
          const over = (min - Math.sqrt(d2)) * 0.5 * ENEMY.separation;
          const mi = ri * ri;
          const mj = rj * rj;
          const wi = mj / (mi + mj);
          const wj = mi / (mi + mj);
          pushX[i] = (pushX[i] as number) - (ux / d) * over * 2 * wi;
          pushZ[i] = (pushZ[i] as number) - (uz / d) * over * 2 * wi;
          pushX[j] = (pushX[j] as number) + (ux / d) * over * 2 * wj;
          pushZ[j] = (pushZ[j] as number) + (uz / d) * over * 2 * wj;
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const px = pushX[i] as number;
    const pz = pushZ[i] as number;
    const e = list[i] as Entity;
    const ri = rs[i] as number;
    const pos = { x: xs[i] as number, z: zs[i] as number };
    let moved = false;
    if (px !== 0 || pz !== 0) {
      // Clamp so a crowd cannot fling a body through a wall in one step.
      const len = Math.hypot(px, pz);
      const k = len > 0.3 ? 0.3 / len : 1;
      moveCircle(sim.nav, pos, px * k, pz * k, ri);
      moved = true;
    }
    if (player) {
      const ddx = pos.x - player.x;
      const ddz = pos.z - player.z;
      const min = ri + player.r;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < min * min) {
        let ux = ddx;
        let uz = ddz;
        let d = Math.sqrt(d2);
        if (d < 1e-6) {
          ux = i % 2 === 0 ? 1 : -1;
          uz = 0;
          d = 1;
        }
        const push = min - d;
        moveCircle(sim.nav, pos, (ux / d) * push, (uz / d) * push, ri);
        moved = true;
      }
    }
    if (moved) e.set(Position, pos);
  }
}
