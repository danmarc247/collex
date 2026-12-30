import { type Entity, getStore } from 'koota';
import { BARKS, ENEMY, ENEMY_STATS, NAV, staggerStepsOf } from '../../tuning';
import { Paint } from '../../world/events';
import { cellAt, lineOfSight } from '../../world/nav';
import { pursuitField } from '../../world/pursuit';
import { Q_DECOY_POS, Q_ENEMY_FULL } from '../../world/queries';
import { Body, Clock, Health, Player, Position, Velocity } from '../../world/traits';
import { getWorldState } from '../ailmentCombos/state';
import { attackReach, prepareMarkedAttacks, type Target, targetFrom, waitWish } from '../attackTurns';
import { getLiveBossState } from '../bossChoreography';
import { campaignEnemyLevel } from '../campaignXp';
import { eventName, stepPlayerArmorShred, wakePack } from '../combat';
import { liveEnemies } from '../combat/enemyState';
import { stepDeathBlasts } from '../deathBlastHits';
import { advanceSlowed } from '../enemyPace';
import { resolveEffectiveEnemyStats } from '../enemyStats';
import { isPaleSovereignCasting } from '../finaleRuntime';
import { coolantPoolsOf } from '../hazardStrikes';
import { emit, must, run, type SimInternal, turnToward } from '../internal';
import { paintGrid } from '../paint';
import { shouldRevealStragglerPings } from '../sectorClearance';
import { holdPosts, isFixed, shieldTurn, stepSupport, supportMap } from '../supportRoles';
import { type TacticRec, tacticsBegin } from '../tactics';
import { stepAsleep } from './asleep';
import { applyBossEffects } from './bossEffects';
import { type EnemyColumns, enemyColumns, readEnemyInto, writeEnemy } from './columns';
import { stepFoundryEffects } from './foundry';
import { initializeLiveEnemies, syncSector2LiveMeta } from './initialize';
import { type Ground, moveBody, paintAtCell, standsStill } from './moveBody';
import { stepRoomPacks } from './roaming';
import { separate, separationFor } from './separation';
import type { EnemyRec } from './shared';
import { enemyStatsOf, speciesRecords } from './species';
import { strikeStep } from './strike';
import { beginWindup, phaseSteps } from './windup';

let losCache = new Int8Array(256);

/* Scratch of the enemy the loop is at. Nothing called from the loop keeps one of these. */
const E: EnemyRec = {
  kind: 'standin',
  state: 'idle',
  stateSteps: 0,
  pack: 0,
  elite: false,
  level: 1,
  awake: false,
  fragile: false,
  stagger: 0,
  attackCooldown: 0,
  speed: 0,
  attack: 0,
};
const pos = { x: 0, z: 0 };
const vel = { x: 0, z: 0 };
const fac = { angle: 0 };
const playerTargetScratch: { x: number; z: number; r: number } = { x: 0, z: 0, r: 0 };
const decoyScratch: Target[] = [];
const decoyPool: { x: number; z: number; r: number }[] = [];
const groundScratch: { paint: Ground['paint']; pools: Ground['pools'] } = {
  paint: null as unknown as Ground['paint'],
  pools: null as unknown as Ground['pools'],
};

/**
 * A strike can freeze its own source (Freeze Dodge Cue: hurtPlayer sets `frozen` on the stored record).
 * The loop holds a local copy of the Enemy record and writes it back at the end of the step, so
 * take the freeze over into that copy or the write-back would erase it. Returns true when frozen.
 */
function adoptFreeze(columns: EnemyColumns, row: number, E: EnemyRec): boolean {
  if (E.state === 'frozen') return true;
  if (columns.enemy.state[row] !== 'frozen') return false;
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
  let player: Target | null = null;
  if (alive && pe && pp) {
    playerTargetScratch.x = pp.x;
    playerTargetScratch.z = pp.z;
    playerTargetScratch.r = pe.has(Body)
      ? (getStore(world, Body).radius[(pe as number) & 0xfffff] as number)
      : must(pe.get(Body)).radius;
    player = playerTargetScratch;
  }
  const dodging = P?.state === 'dodge';

  applyBossEffects(sim, player, pe, pp);
  stepDeathBlasts(sim);

  const list = world.query(Q_ENEMY_FULL);
  const n = list.length;
  const columns = n > 0 ? enemyColumns(world) : null;

  const tick = must(world.get(Clock)).tick;
  // Wake: player within range and in sight of any sleeping member.
  if (player && n > 0 && columns) {
    const last = sim.levelKills > 0 && shouldRevealStragglerPings(n) && campaignEnemyLevel(sim) !== null;
    if (last) pursuitField(sim.nav);
    const R2 = ENEMY.wakeRange * ENEMY.wakeRange;
    const { enemy, position } = columns;
    for (let i = 0; i < n; i++) {
      const row = (list[i] as number) & 0xfffff;
      if (enemy.awake[row]) continue;
      const x = position.x[row] as number;
      const z = position.z[row] as number;
      const d2 = (x - player.x) ** 2 + (z - player.z) ** 2;
      if (last || (d2 <= R2 && lineOfSight(sim.nav, sim.level, x, z, player.x, player.z)))
        wakePack(sim, enemy.pack[row] as number);
    }

    // Let a single patrol close a lull. Reuse the walking field so a wall
    // cannot pull a pack from a distant corridor. Never chain this wake.
    if (
      !last &&
      pe &&
      tick % 30 === 0 &&
      sim.levelKills > 0 &&
      tick - sim.lastKillTick >= 120 &&
      campaignEnemyLevel(sim) !== null &&
      sim.nav.target >= 0
    ) {
      const motion = pe.get(Velocity);
      if (motion && motion.x ** 2 + motion.z ** 2 > 1) {
        let cost = 18 * NAV.straight + 1;
        let pack: number | undefined;
        for (const e of list) {
          const row = (e as number) & 0xfffff;
          const cell = cellAt(sim.nav, position.x[row] as number, position.z[row] as number);
          const steps = sim.nav.dist[cell];
          if (steps === undefined || steps > 24 * NAV.straight) continue;
          if (enemy.awake[row]) {
            pack = undefined;
            break;
          }
          if (
            steps >= cost ||
            enemy.kind[row] === 'understudy' ||
            enemy.pack[row] === sim.level.point?.pack ||
            isFixed(world, e)
          )
            continue;
          cost = steps;
          pack = enemy.pack[row];
        }
        if (pack !== undefined) wakePack(sim, pack, 1);
      }
    }
  }

  decoyScratch.length = 0;
  const decoyList = world.query(Q_DECOY_POS);
  if (decoyList.length > 0) {
    const decoyPos = getStore(world, Position);
    for (let i = 0; i < decoyList.length; i++) {
      const row = (decoyList[i] as number) & 0xfffff;
      let d = decoyPool[i];
      if (!d) {
        d = { x: 0, z: 0, r: 0.4 };
        decoyPool[i] = d;
      }
      d.x = decoyPos.x[row] as number;
      d.z = decoyPos.z[row] as number;
      decoyScratch.push(d);
    }
  }
  const decoys = decoyScratch;

  groundScratch.paint = paintGrid(sim);
  groundScratch.pools = coolantPoolsOf(sim);
  const ground: Ground = groundScratch;

  const scratch = separationFor(world, n);
  const { xs, zs, rs } = scratch;
  const tactics = tacticsBegin(sim, list, n);
  const { tacticsIntent, steerChase, steerOut } = tactics;
  if (losCache.length < n) losCache = new Int8Array(Math.max(n, losCache.length * 2));
  losCache.fill(-1, 0, n);
  const initPlayerX = player ? player.x : 0;
  const initPlayerZ = player ? player.z : 0;
  const marked = prepareMarkedAttacks(sim, list, n, player, decoys, tick, losCache);

  if (tactics.hasSleepers) stepRoomPacks(sim, list, n, tactics.awakeCount);
  if (n > 0 && columns) {
    const enemyExtra = sim.enemyExtra;
    const s2MetaMap = sim.sector2EntityMeta;
    const liveMap = liveEnemies(world);
    const supportRoles = supportMap(world);
    const speciesMap = speciesRecords(world);
    const ailmentEnemies = getWorldState(sim).enemies;
    const hasAilments = ailmentEnemies.size > 0;
    let healthStore: ReturnType<typeof getStore<typeof Health>> | null = null;
    for (let i = 0; i < n; i++) {
      const e = list[i] as Entity;
      const row = (e as number) & 0xfffff;
      pos.x = columns.position.x[row] as number;
      pos.z = columns.position.z[row] as number;
      const radius = columns.body.radius[row] as number;
      xs[i] = pos.x;
      zs[i] = pos.z;
      rs[i] = radius;
      const awake = columns.enemy.awake[row] as boolean;
      const state = columns.enemy.state[row] as EnemyRec['state'];
      if (!awake && state === 'dead') continue;
      if (awake) {
        readEnemyInto(columns, row, E);
      } else {
        E.kind = columns.enemy.kind[row] as EnemyRec['kind'];
        E.state = state;
        E.pack = columns.enemy.pack[row] as number;
        E.awake = false;
      }
      const rawLive = liveMap?.get(e);
      const s2Meta = s2MetaMap?.[e as number];
      const bossArch = E.kind === 'understudy' ? getLiveBossState(world, e)?.bossArchetype : undefined;
      const S =
        !rawLive && !s2Meta && E.kind !== 'understudy' && !supportRoles?.has(e) && !speciesMap?.has(e)
          ? ENEMY_STATS[E.kind]
          : bossArch === 'pale_sovereign'
            ? resolveEffectiveEnemyStats(E, rawLive, 'pale_sovereign')
            : enemyStatsOf(sim, e, E, rawLive);
      const ex = enemyExtra.get(e);
      if (!ex) continue;
      const live =
        rawLive && s2Meta && rawLive.archetypeId !== s2Meta.archetypeId
          ? syncSector2LiveMeta(sim, e, rawLive)
          : rawLive;
      if (!awake) {
        stepAsleep(sim, e, columns, row, E, S, ex, radius, live, ground);
        xs[i] = columns.position.x[row] as number;
        zs[i] = columns.position.z[row] as number;
        continue;
      }
      vel.x = columns.velocity.x[row] as number;
      vel.z = columns.velocity.z[row] as number;
      fac.angle = columns.facing.angle[row] as number;
      const archetypeId = live?.archetypeId ?? s2Meta?.archetypeId;

      let wantX = 0;
      let wantZ = 0;
      let speedMul = live?.affixSpeedMult ?? 1;
      let faceTarget = false;

      if (hasAilments && ailmentEnemies.has(e)) {
        speedMul *= advanceSlowed(sim, e, E, tick);
      } else {
        E.stateSteps++;
        if (E.attackCooldown > 0) E.attackCooldown--;
      }

      if (live) stepFoundryEffects(sim, e, live, archetypeId, pos, tick, player, pe, pp);

      const target = targetFrom(pos, player, decoys);
      const dx = target ? target.x - pos.x : 0;
      const dz = target ? target.z - pos.z : 0;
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
          if (E.stateSteps >= staggerStepsOf(E.kind, E.elite)) {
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
              healthStore ??= getStore(world, Health);
              const hp = healthStore.hp[row] as number;
              const max = healthStore.max[row] as number;
              const at = ENEMY.bossSummonAt[ex.summons];
              if (at !== undefined && hp / max <= at) {
                ex.summons++;
                ex.summonPending = true;
              }
            }
          }
          const losValid = !player || (player.x === initPlayerX && player.z === initPlayerZ);
          let losVal: -1 | 0 | 1 = dist >= 16 ? 0 : losValid ? (losCache[i] as -1 | 0 | 1) : -1;
          const reach = attackReach(S, target, radius);
          const sovereignCasting = bossArch === 'pale_sovereign' && isPaleSovereignCasting(sim);
          let ready = false;
          if (!isS2Boss && !sovereignCasting && E.attackCooldown === 0 && dist <= reach) {
            if (dist < 1.5) ready = true;
            else {
              if (losVal === -1) {
                losVal = lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z) ? 1 : 0;
              }
              ready = losVal === 1;
            }
          }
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
            steerChase(
              sim,
              e,
              i,
              E,
              S,
              ex,
              tactic,
              pos,
              target,
              dist,
              losVal === -1 ? -1 : losVal === 1,
              steerReach,
              target === player,
            );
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
            adoptFreeze(columns, row, E);
          }
          break;
        case 'strike':
          strikeStep(sim, e, E, S, ex, pos, fac, radius, player);
          if (adoptFreeze(columns, row, E)) break;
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

      // Logarithmic inertia locomotion with surface traction and wall-tangent gliding.
      const cell = cellAt(sim.nav, pos.x, pos.z);
      const paint = paintAtCell(ground, S, cell);
      if (standsStill(sim, e, E.state, E.kind)) {
        wantX = 0;
        wantZ = 0;
        vel.x *= 0.5;
        vel.z *= 0.5;
      }
      E.speed = moveBody(
        sim,
        ground,
        paint,
        E.kind,
        radius,
        pos,
        vel,
        wantX,
        wantZ,
        S.speed * speedMul,
        cell,
      );
      if (E.speed > 0.4 && (tick + ((e as number) & 15)) % 24 === 0) {
        const name = eventName(sim, e);
        if (name.archetype) emit(sim, { type: 'move', kind: E.kind, ...name, x: pos.x, z: pos.z });
      }

      const shield = shieldTurn(sim, e, E.state);
      if (shield !== null) faceTarget = true;
      const turn = ENEMY.turnRate * (paint === Paint.CYAN ? ENEMY.cyanTurn : 1) * (shield ?? 1);
      if (E.state === 'chase' || E.state === 'recover') {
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

    separate(sim, list, n, player && !dodging ? player : null, scratch, columns);
  }
  holdPosts(sim);
}
