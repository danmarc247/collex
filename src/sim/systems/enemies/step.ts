import type { Entity } from 'koota';
import {
  ENEMY_INERTIA_PROFILES,
  type EnemyInertiaProfile,
  resolveEnemySurfaceTraction,
  stepEnemyHexMove,
} from '../../ai/enemyLocomotion';
import { ROAMING_TUNING, stepFixedPost, stepSmallCorridor } from '../../ai/enemyRoaming';
import { Paint } from '../../events';
import { type EnemyKind, Surface } from '../../level';
import { cellAt, lineOfSight } from '../../nav';
import { Body, Clock, Decoy, Enemy, Facing, Health, Player, Position, Velocity } from '../../traits';
import { BARKS, ENEMY, ENEMY_STATS, PAINT_RULES } from '../../tuning';
import { attackReach, prepareMarkedAttacks, type Target, targetFrom, waitWish } from '../attackTurns';
import { isBossInvulnerable } from '../bossChoreography';
import { getEnemyLiveState, stepPlayerArmorShred, wakePack } from '../combat';
import { stepDeathBlasts } from '../deathBlastHits';
import { advanceSlowed } from '../enemyPace';
import { coolantPoolsOf, slowedByCoolant } from '../hazardStrikes';
import { emit, must, run, type SimInternal, turnToward } from '../internal';
import { paintGrid, paintIn } from '../paint';
import { holdPosts, shieldTurn, stepSupport } from '../supportRoles';
import { type TacticRec, tacticsBegin } from '../tactics';
import { applyBossEffects } from './bossEffects';
import { enemyColumns, readEnemy, rowOf, writeEnemy } from './columns';
import { stepFoundryEffects } from './foundry';
import { initializeLiveEnemies, syncSector2LiveMeta } from './initialize';
import { ensureRoamingEntry, roamingHeadingToFacing, stepRoomPacks } from './roaming';
import { separate, separationFor } from './separation';
import { type EnemyRec, STEP_S } from './shared';
import { enemyStatsOf } from './species';
import { strikeStep } from './strike';
import { beginWindup, phaseSteps } from './windup';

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
  flying: false,
};

/** Profiles of bodies that are not as wide as their kind; the species allow only a few widths. */
const sizedProfiles = new Map<EnemyKind, Map<number, EnemyInertiaProfile>>();

function inertiaProfileFor(kind: EnemyKind, radius: number): EnemyInertiaProfile {
  const base = kind === 'understudy' ? UNDERSTUDY_INERTIA_PROFILE : ENEMY_INERTIA_PROFILES[kind];
  if (Math.abs(radius - base.radius) <= 1e-6) return base;
  let sized = sizedProfiles.get(kind);
  if (!sized) {
    sized = new Map();
    sizedProfiles.set(kind, sized);
  }
  let profile = sized.get(radius);
  if (!profile) {
    profile = { ...base, radius };
    sized.set(radius, profile);
  }
  return profile;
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
export function enemyStep(sim: SimInternal): void {
  initializeLiveEnemies(sim, false);
  stepPlayerArmorShred(sim);

  const world = sim.world;
  const pe = sim.player;
  const r = run(world);
  const pp = pe ? must(pe.get(Position)) : null;
  const P = pe ? must(pe.get(Player)) : null;
  const alive = !!pp && !!P && r.flow === 'playing' && P.state !== 'dead';
  const player: Target | null = alive && pe && pp ? { x: pp.x, z: pp.z, r: must(pe.get(Body)).radius } : null;
  const dodging = P?.state === 'dodge';

  applyBossEffects(sim, player, pe, pp);
  stepDeathBlasts(sim);

  // Wake: player within range and in sight of any sleeping member.
  if (player) {
    const R2 = ENEMY.wakeRange * ENEMY.wakeRange;
    world.query(Enemy, Position).useStores(([enemy, position], sleepers) => {
      for (const e of sleepers) {
        const row = rowOf(e);
        if (enemy.awake[row]) continue;
        const x = position.x[row] as number;
        const z = position.z[row] as number;
        const d2 = (x - player.x) ** 2 + (z - player.z) ** 2;
        if (d2 <= R2 && lineOfSight(sim.nav, sim.level, x, z, player.x, player.z))
          wakePack(sim, enemy.pack[row] as number);
      }
    });
  }

  const decoys: Target[] = [];
  for (const e of world.query(Decoy, Position)) {
    const p = must(e.get(Position));
    decoys.push({ x: p.x, z: p.z, r: 0.4 });
  }

  const list = world.query(Enemy, Position, Velocity, Body, Facing);
  const n = list.length;
  const columns = enemyColumns(world);
  const paintCells = paintGrid(sim);
  const pools = coolantPoolsOf(sim);

  const scratch = separationFor(world, n);
  const { xs, zs, rs } = scratch;
  const tick = must(world.get(Clock)).tick;
  const { tacticsIntent, steerChase, steerOut } = tacticsBegin(sim, list, n);
  const marked = prepareMarkedAttacks(sim, list, n, player, decoys, tick);

  stepRoomPacks(sim, list, n);
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const row = rowOf(e);
    const E = readEnemy(columns, row);
    const pos = { x: columns.position.x[row] as number, z: columns.position.z[row] as number };
    const radius = columns.body.radius[row] as number;
    xs[i] = pos.x;
    zs[i] = pos.z;
    rs[i] = radius;
    const rawLive = getEnemyLiveState(world, e);
    const s2Meta = sim.sector2EntityMeta?.[e as number];
    const S = enemyStatsOf(sim, e, E, rawLive);
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    const vel = { x: columns.velocity.x[row] as number, z: columns.velocity.z[row] as number };
    const fac = { angle: columns.facing.angle[row] as number };
    const live = rawLive && s2Meta ? syncSector2LiveMeta(sim, e, rawLive) : rawLive;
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
          const st = entry.state;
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
      speedMul *= advanceSlowed(sim, e, E, tick);

      if (live) stepFoundryEffects(sim, e, live, archetypeId, pos, tick, player, pe, pp);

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

      const own = stepSupport(sim, e, E, pos, fac.angle, target, tick);
      if (own) {
        wantX = own.x;
        wantZ = own.z;
        faceTarget = true;
      }
      switch (own ? 'support' : E.state) {
        case 'support':
          break;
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
          const wait = waitWish(ex, tick, ready && wantX === 0 && wantZ === 0, E.pack, dx, dz, dist);
          if (wait) {
            wantX = wait.x;
            wantZ = wait.z;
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
    const paint = S.flying ? 0 : paintIn(paintCells, pos.x, pos.z);
    const profile = inertiaProfileFor(E.kind, radius);
    const dry = resolveEnemySurfaceTraction(profile, surface, paint);
    const wet = slowedByCoolant(pools, pos.x, pos.z, dry);
    const traction = paint === Paint.OCHRE ? { ...wet, speedMult: PAINT_RULES.ochreSlow } : wet;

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

    const { x: ox, z: oz } = pos;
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

    const shield = shieldTurn(sim, e, E.state);
    if (shield !== null) faceTarget = true;
    const turn = ENEMY.turnRate * (paint === Paint.CYAN ? ENEMY.cyanTurn : 1) * (shield ?? 1);
    if (!E.awake && roamingHeading !== null) {
      fac.angle = turnToward(fac.angle, roamingHeading, turn * 0.35);
    } else if (E.state === 'chase' || E.state === 'recover') {
      if (faceTarget && target) fac.angle = turnToward(fac.angle, Math.atan2(dx, dz), turn);
      else if (E.speed > 0.3) fac.angle = turnToward(fac.angle, Math.atan2(vel.x, vel.z), turn);
    }
    xs[i] = pos.x;
    zs[i] = pos.z;
    writeEnemy(columns, row, E);
    columns.position.x[row] = pos.x;
    columns.position.z[row] = pos.z;
    columns.velocity.x[row] = vel.x;
    columns.velocity.z[row] = vel.z;
    columns.facing.angle[row] = fac.angle;
  }

  separate(sim, list, n, player && !dodging ? player : null, scratch);
  holdPosts(sim);
}
