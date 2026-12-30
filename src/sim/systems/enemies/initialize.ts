import { type Entity, getStore } from 'koota';
import {
  ACT2_AFFIX_DEFS,
  ACT2_ENEMY_ROSTER,
  type Act2AffixId,
  assignCampaignAffixesWithAntiClumping,
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  type CampaignAffixSpawnInput,
  ENEMY_AFFIX_POOL,
  type EnemyAffixCategory,
  type EnemyAffixId,
  type EnemyLevelRole,
  resolveAct2AffixesFromCampaign,
  rollSpawnLevel,
  SECTOR1_BARRED_AFFIXES,
} from '../../enemies';
import type { EnemyKind } from '../../level';
import { ENEMY } from '../../tuning';
import { Q_ENEMY_POS_HEALTH } from '../../world/queries';
import { Clock, Enemy, Health, Position } from '../../world/traits';
import { registerLiveBoss } from '../bossChoreography';
import { campaignEnemyLevel, paysAsElite } from '../campaignXp';
import { type EnemyLiveState, enemyMaxHp, getEnemyBaseHpMult, levelMult, setEnemyLiveState } from '../combat';
import { liveEnemies } from '../combat/enemyState';
import { getEnemiesInitState, markEnemiesInitDirty, setEnemiesInitState } from '../combat/spawn';
import { isAct2EnemyKind } from '../enemyStats';
import { must, run, type SimInternal } from '../internal';
import { corruptedAffixes } from '../replayContracts/corruption';
import { ID_MASK } from './shared';

export { markEnemiesInitDirty };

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

export function syncSector2LiveMeta(sim: SimInternal, e: Entity, live: EnemyLiveState): EnemyLiveState {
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
  const needsShieldInit = (live.maxShieldPool ?? 0) === 0 && maxShieldPool > 0;
  const nextMaxShieldPool = needsShieldInit ? maxShieldPool : (live.maxShieldPool ?? maxShieldPool);
  const nextShieldPool = needsShieldInit ? maxShieldPool : (live.shieldPool ?? maxShieldPool);
  const nextFerroArmor =
    (live.ferroArmor ?? 0) === 0 && ferroArmor > 0 ? ferroArmor : (live.ferroArmor ?? ferroArmor);
  const next: EnemyLiveState = {
    ...live,
    archetypeId: s2Meta.archetypeId,
    act2Affixes,
    shieldPool: nextShieldPool,
    maxShieldPool: nextMaxShieldPool,
    shieldRegenDelaySteps: live.shieldRegenDelaySteps ?? 0,
    ferroArmor: nextFerroArmor,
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
  const r = run(sim.world);
  const playerLevel = Math.max(1, Math.floor(r.level));
  const skipRefLv1 = !includeReferenceLv1 && r.scene === 'reference' && playerLevel === 1;
  const initState = getEnemiesInitState(sim.world);
  if (
    initState &&
    !initState.dirty &&
    initState.lastS2Meta === sim.sector2EntityMeta &&
    (!initState.skippedRefLv1 || skipRefLv1)
  ) {
    return;
  }

  const enemies = sim.world.query(Q_ENEMY_POS_HEALTH);
  const states = liveEnemies(sim.world);
  let uninitialized: Entity[] | undefined;
  let didSkipRefLv1 = false;

  for (const e of enemies) {
    const live = states?.get(e);
    if (live) {
      if (sim.sector2EntityMeta) syncSector2LiveMeta(sim, e, live);
    } else if (!skipRefLv1 || must(e.get(Enemy)).kind === 'understudy') {
      uninitialized ??= [];
      uninitialized.push(e);
    } else {
      didSkipRefLv1 = true;
    }
  }
  if (initState) {
    initState.dirty = false;
    initState.skippedRefLv1 = didSkipRefLv1;
    initState.lastS2Meta = sim.sector2EntityMeta;
  } else {
    setEnemiesInitState(sim.world, {
      dirty: false,
      skippedRefLv1: didSkipRefLv1,
      lastS2Meta: sim.sector2EntityMeta,
    });
  }
  if (!uninitialized) return;

  // Clustering only affects new rolls. Read current positions when a spawn actually needs them.
  const enemy = getStore(sim.world, Enemy);
  const position = getStore(sim.world, Position);
  const health = getStore(sim.world, Health);
  const existingAffixed: { x: number; z: number; category: EnemyAffixCategory; clusterCount: number }[] = [];
  if (states) {
    for (const e of enemies) {
      const live = states.get(e);
      if (!live?.affixes.length) continue;
      const row = (e as number) & ID_MASK;
      existingAffixed.push({
        x: position.x[row] as number,
        z: position.z[row] as number,
        category: live.category,
        clusterCount: 1,
      });
    }
  }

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
    row: number;
    kind: EnemyKind;
    elite: boolean;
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
    const row = (e as number) & ID_MASK;
    const kind = enemy.kind[row] as EnemyKind;
    const elite = enemy.elite[row] as boolean;
    const pos = { x: position.x[row] as number, z: position.z[row] as number };
    const s2Meta = sim.sector2EntityMeta?.[e as number];
    const { role, category } = enemyRoleAndCategory(kind, elite);
    const shouldUseS2Level =
      s2Meta !== undefined &&
      (campaign
        ? !campaign.followsPlayer
        : kind === 'understudy'
          ? s2Meta.isBoss && s2Meta.spawnLevel >= playerLevel + 3
          : playerLevel <= s2Meta.spawnLevel + 2);
    const spawnLevel = shouldUseS2Level
      ? s2Meta.spawnLevel
      : rollSpawnLevel({
          seed,
          zoneId,
          floorIndex,
          enemyId: row,
          characterLevel: campaign?.level ?? playerLevel,
          // An elite of a replay contract keeps the level of the enemy it replaced, and so its XP.
          role: paysAsElite(sim, e, elite) === elite ? role : enemyRoleAndCategory(kind, false).role,
        });
    pendingMeta.push({
      entity: e,
      row,
      kind,
      elite,
      pos,
      role,
      category,
      spawnLevel,
      s2Meta,
    });
    if (!s2Meta) {
      affixInputs.push({
        id: row,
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
      if (!meta.s2Meta.isBoss && meta.kind !== 'understudy') {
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

    const corrupted = corruptedAffixes(sim, affixes, meta.row);
    if (corrupted !== affixes) {
      affixes = corrupted;
      if (meta.s2Meta) act2Affixes = resolveAct2AffixesFromCampaign(affixes);
    }

    const agg = useAct2Multipliers ? computeAct2AffixAggregate(act2Affixes) : computeAffixAggregate(affixes);
    const baseHpMult = getEnemyBaseHpMult(sim.world, meta.entity);
    enemy.level[meta.row] = meta.spawnLevel;

    const hp = health.hp[meta.row] as number;
    const max = health.max[meta.row] as number;
    let nextMax = max;
    if (max < 100_000) {
      const s2Arch = meta.s2Meta?.archetypeId;
      const baseHp =
        meta.kind !== 'understudy' && !meta.s2Meta?.isBoss && isAct2EnemyKind(s2Arch)
          ? ACT2_ENEMY_ROSTER[s2Arch].hp *
            levelMult(meta.spawnLevel) *
            (!useAct2Multipliers && meta.elite ? ENEMY.eliteHp : 1)
          : enemyMaxHp(meta.kind, meta.spawnLevel, meta.elite);
      nextMax = Math.max(1, Math.round(baseHp * baseHpMult * agg.hpMult));
      const hpRatio = max > 0 ? Math.min(1, Math.max(0, hp / max)) : 1;
      const nextHp = hp > 0 ? Math.max(1, Math.round(hpRatio * nextMax)) : 0;
      health.hp[meta.row] = nextHp;
      health.max[meta.row] = nextMax;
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
