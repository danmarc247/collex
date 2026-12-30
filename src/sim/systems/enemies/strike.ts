import type { Entity } from 'koota';
import { ACT2_ENEMY_ROSTER, ENEMY_AFFIX_POOL } from '../../enemies';
import { BARKS, ENEMY, ENEMY_STATS, type EnemyStats } from '../../tuning';
import { isLineClear, lineOfSight } from '../../world/nav';
import { Facing, Position, PrevPosition, Projectile, Velocity } from '../../world/traits';
import { applyAilmentBuildup } from '../ailments';
import type { Target } from '../attackTurns';
import { moveCircle, moveEnemy } from '../collide';
import {
  applyPlayerArmorShred,
  type EnemyLiveState,
  enemyFightLevel,
  getEnemyLiveState,
  hurtPlayer,
  spawnEnemy,
} from '../combat';
import { SMELTER_AURA_RADIUS } from '../enemyAuras';
import { attackDamage } from '../enemyStats';
import { angleDiff, type EnemyExtra, emit, must, type SimInternal } from '../internal';
import { gapLevelOf } from '../levelGap';
import { type Spot, strikeReaches, strikeThreat } from '../preciseDodge';
import { fireBurst } from '../supportRoles/burst';
import { getSmelterHeatMap } from './foundry';
import { initializeLiveEnemies } from './initialize';
import { type EnemyRec, STEP_S, TAU } from './shared';
import { speciesSize } from './species';
import { smelterLanes } from './windup';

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
    knockback: kind === 'zap' ? ENEMY_STATS.drone.knockback : 0.3,
    stagger: 0,
    sx: x,
    sz: z,
    tx,
    tz,
    total: ttl,
    source: from as number,
    level: enemyFightLevel(sim, from),
    gapLevel: gapLevelOf(sim, from),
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
  threat: string,
): boolean {
  if (!hurtPlayer(sim, dmg, fromX, fromZ, knockback, source, { threat })) return false;
  if (!live) return true;
  for (const id of live.affixes) {
    const ailment = ENEMY_AFFIX_POOL[id].ailment;
    if (ailment) applyAilmentBuildup(sim, ailment, 25, id, source);
  }
  return true;
}

function muzzlePoint(
  sim: SimInternal,
  x: number,
  z: number,
  ox: number,
  oz: number,
): readonly [number, number] {
  const mx = x + ox;
  const mz = z + oz;
  return isLineClear(sim.nav, x, z, mx, mz) ? [mx, mz] : [x, z];
}

function hasStrikeLos(sim: SimInternal, fromX: number, fromZ: number, player: Spot): boolean {
  return lineOfSight(sim.nav, sim.level, fromX, fromZ, player.x, player.z);
}

/** A lunging body hits only a player who stands inside the marker of the lunge. */
function lungeHits(
  at: Spot,
  r: number,
  pos: { x: number; z: number },
  fac: { angle: number },
  ex: EnemyExtra,
  S: EnemyStats,
  size: number,
): boolean {
  return (
    Math.hypot(at.x - pos.x, at.z - pos.z) <= ENEMY.lungeHitRadius * size + r &&
    inArc(at.x, at.z, r, ex.tx, ex.tz, fac.angle, S.arc, S.reach)
  );
}

/** Strike effects of a step in the strike state. */
export function strikeStep(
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
  const size = speciesSize(sim.world, e);
  const sin = Math.sin(fac.angle);
  const cos = Math.cos(fac.angle);
  const threat = strikeThreat(sim, e, E.stateSteps);
  /** Whether the strike reaches the player, who may just have rolled out of it. */
  const reaches = (to: Target, covers: (at: Spot) => boolean) =>
    strikeReaches(sim, threat, to, (at) => covers(at) && hasStrikeLos(sim, pos.x, pos.z, at));

  if (arch === 'foundry_smelter') {
    if (first) {
      const def = ACT2_ENEMY_ROSTER.foundry_smelter;
      const mech = def.mechanic;
      const ttl = Math.ceil((def.attackRange / Math.max(1, def.projectileSpeed)) * 60);
      const boltDmg = Math.max(1, Math.round(dmg * 0.55));
      for (const lane of smelterLanes(fac.angle)) {
        const [mx, mz] = muzzlePoint(sim, pos.x, pos.z, Math.sin(lane) * radius, Math.cos(lane) * radius);
        spawnEnemyProjectile(
          sim,
          'zap',
          e,
          mx,
          mz,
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
        if (
          player &&
          Math.hypot(player.x - pos.x, player.z - pos.z) <= SMELTER_AURA_RADIUS &&
          hasStrikeLos(sim, pos.x, pos.z, player)
        ) {
          applyAilmentBuildup(sim, 'burn', mech.hitBurnBuildup, 'foundry_smelter', e);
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
    const lungeStep = def.speed * speedMult * size * STEP_S;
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
    moveEnemy(sim.nav, pos, sin * lungeStep, cos * lungeStep, radius);
    if (!ex.struck && player && reaches(player, (at) => lungeHits(at, player.r, pos, fac, ex, S, size))) {
      ex.struck = true;
      hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, def.knockback, live, threat);
    }
    return;
  }

  if (arch === 'sodium_arc_drone') {
    if (first) {
      const def = ACT2_ENEMY_ROSTER.sodium_arc_drone;
      const mech = def.mechanic;
      const ttl = Math.ceil((def.attackRange / Math.max(1, def.projectileSpeed)) * 60);
      const [mx, mz] = muzzlePoint(sim, pos.x, pos.z, sin * radius, cos * radius);
      spawnEnemyProjectile(
        sim,
        'zap',
        e,
        mx,
        mz,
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
        if (
          player &&
          Math.hypot(player.x - pos.x, player.z - pos.z) <= chainRadius + player.r &&
          hasStrikeLos(sim, pos.x, pos.z, player)
        ) {
          applyAilmentBuildup(sim, 'shock', shockAmt, 'sodium_arc_drone', e);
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
      const slamRadius = S.reach;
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
      if (
        player &&
        reaches(player, (at) => Math.hypot(at.x - ex.tx, at.z - ex.tz) <= slamRadius + player.r)
      ) {
        if (hitPlayerFromEnemy(sim, e, dmg * slamDamageMult, ex.tx, ex.tz, def.knockback, live, threat)) {
          applyPlayerArmorShred(sim, shredDuration);
        }
      }
    }
    return;
  }

  switch (S.shape) {
    case 'arc':
      if (
        first &&
        player &&
        reaches(player, (at) => inArc(at.x, at.z, player.r, pos.x, pos.z, fac.angle, S.arc, S.reach))
      ) {
        hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live, threat);
      }
      break;
    case 'slam':
      if (
        first &&
        player &&
        reaches(player, (at) => Math.hypot(at.x - ex.tx, at.z - ex.tz) <= S.reach + player.r)
      ) {
        hitPlayerFromEnemy(sim, e, dmg, ex.tx, ex.tz, S.knockback, live, threat);
      }
      break;
    case 'lunge': {
      const step = (ENEMY.lungeDistance * size) / S.active;
      moveEnemy(sim.nav, pos, sin * step, cos * step, radius);
      if (!ex.struck && player && reaches(player, (at) => lungeHits(at, player.r, pos, fac, ex, S, size))) {
        ex.struck = true;
        hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live, threat);
      }
      break;
    }
    case 'canister':
      if (first) spawnEnemyProjectile(sim, 'canister', e, pos.x, pos.z, fac.angle, dmg, ex.tx, ex.tz);
      break;
    case 'zap':
      if (first) {
        const [mx, mz] = muzzlePoint(sim, pos.x, pos.z, sin * radius, cos * radius);
        spawnEnemyProjectile(sim, 'zap', e, mx, mz, fac.angle, dmg, 0, 0);
      }
      break;
    case 'burst':
      fireBurst(sim, e, E.stateSteps, pos, fac.angle, dmg, (a, damage, ttl) => {
        const [mx, mz] = muzzlePoint(sim, pos.x, pos.z, sin * radius, cos * radius);
        spawnEnemyProjectile(sim, 'zap', e, mx, mz, a, damage, 0, 0, undefined, undefined, ttl);
      });
      break;
    case 'boss':
      if (E.attack === 0) {
        if (
          first &&
          player &&
          reaches(player, (at) => inArc(at.x, at.z, player.r, pos.x, pos.z, fac.angle, S.arc, S.reach))
        ) {
          hitPlayerFromEnemy(sim, e, dmg, pos.x, pos.z, S.knockback, live, threat);
        }
      } else if (E.attack === 1) {
        if (E.stateSteps % ENEMY.bossSlamGap === 0) {
          const i = E.stateSteps / ENEMY.bossSlamGap;
          if (i < 3 && player) {
            const d = ENEMY.bossSlamStart + i * ENEMY.bossSlamSpacing;
            const cx = pos.x + sin * d;
            const cz = pos.z + cos * d;
            if (
              reaches(
                player,
                (at) =>
                  Math.hypot(at.x - cx, at.z - cz) <= ENEMY.bossSlamRadius + player.r &&
                  hasStrikeLos(sim, cx, cz, at),
              )
            ) {
              hitPlayerFromEnemy(sim, e, dmg, cx, cz, S.knockback, live, threat);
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
