import { type Entity, getStore } from 'koota';
import { HEX_R } from '../core';
import { Tile } from '../level';
import { ENEMY, PROPS, RIFLE_STILL } from '../tuning';
import { Paint } from '../world/events';
import { cellAt, lineOfSight } from '../world/nav';
import { Q_DECOY, Q_PROJ_POS_VEL } from '../world/queries';
import { Body, Enemy, Position, Projectile, type ProjectileKind, Velocity } from '../world/traits';
import { damageEnemy, hitProvingTarget, hurtPlayer } from './combat';
import { deflectsProjectile } from './combatHooks';
import { describeEnemy } from './damageHistory';
import { FINALE_ARENA } from './finaleTuning';
import { getWorldFloorHazardsState } from './floorHazardState';
import { strikeHazardAt } from './hazardStrikes';
import type { SimInternal } from './internal';
import { splatBlob } from './paint';
import { creditDodge, preciseDodgeFrom, shotThreat, strikeReaches } from './preciseDodge';
import { EnemyIndex, PropIndex } from './projectilesIndex';
import { damageProp } from './props';
import { bounceShot, columnStops, harnessBlocks, relicShotHit } from './relics';
import { isReturning, passDamage, steerBack, turnBack } from './relics/tradeoffs/deadChannel';
import { shieldStops } from './supportRoles';
import type { TrapSimState } from './trapsAndDestructibles';

const STEP_S = 1 / 60;
/** Two points of one hexagonal cell are never farther apart. */
const CELL_SPAN = 2 * HEX_R;
const _TILE_WALL = Tile.WALL;
const _PROP_HIT_RADIUS = PROPS.hitRadius;
const UNKNOWN = { id: 'unknown' } as const;

const enemies = new EnemyIndex();
const props = new PropIndex();

/** True when a canister or a pipe that still holds is in reach: only then a shot can strike one. */
function hazardInReach(state: TrapSimState | null, x: number, z: number, radius: number): boolean {
  if (!state) return false;
  const reach = _PROP_HIT_RADIUS + radius;
  const reach2 = reach * reach;
  for (let i = 0; i < state.slagCanisters.length; i++) {
    const c = state.slagCanisters[i];
    if (c && !c.detonated) {
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz <= reach2) return true;
    }
  }
  for (let i = 0; i < state.coolantConduits.length; i++) {
    const c = state.coolantConduits[i];
    if (c && !c.ruptured) {
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz <= reach2) return true;
    }
  }
  return false;
}

/** Share of its damage that a rifle round deals to `t`. */
function roundScale(
  sim: SimInternal,
  enemyStore: ReturnType<typeof getStore<typeof Enemy>>,
  tRow: number,
): number {
  if (enemyStore.kind[tRow] === 'understudy') return RIFLE_STILL.bossRoundScale;
  if (enemyStore.pack[tRow] === FINALE_ARENA.operativePack && sim.level.zoneId === FINALE_ARENA.zoneId)
    return FINALE_ARENA.operativeRoundScale;
  return 1;
}

/** Moves projectiles, resolves hits against walls, bodies and props. */
export function projectileStep(sim: SimInternal): void {
  const { world } = sim;
  const shots = world.query(Q_PROJ_POS_VEL);
  if (shots.length === 0) return;
  const pe = sim.player;
  const shot = getStore(world, Projectile);
  const position = getStore(world, Position);
  const velocity = getStore(world, Velocity);
  let enemyStore: ReturnType<typeof getStore<typeof Enemy>> | null = null;
  const playerRow = pe ? (pe as number) & 0xfffff : -1;
  const playerR = pe ? (pe.get(Body)?.radius ?? 0) : 0;
  const dodgedFrom = preciseDodgeFrom(sim);
  const hazards = getWorldFloorHazardsState(sim);
  const pos = { x: 0, z: 0 };
  const vel = { x: 0, z: 0 };
  let propsReady = false;
  let enemiesReady = false;
  /** The enemy index is out of date: something was hit since it was filled. */
  let stale = false;
  /**
   * An entity went away since the last query. koota takes removed entities out of its lists at the next
   * query, all at once, and the order it leaves behind depends on that moment. So there is one query for
   * each removal, even when its result is not needed.
   */
  let removed = false;
  const commitRemovals = () => {
    if (removed || stale) world.query(Q_DECOY);
    removed = false;
  };
  const resolveEnemySource = (ex: { source: number } | undefined): Entity | null => {
    if (!ex) return null;
    commitRemovals();
    const from = ex.source as Entity;
    return world.has(from) && from.has(Enemy) ? from : null;
  };

  for (let si = 0; si < shots.length; si++) {
    const e = shots[si] as Entity;
    if (!world.has(e)) continue;
    const row = (e as number) & 0xfffff;
    const kind = shot.kind[row] as ProjectileKind;
    const fromPlayer = shot.fromPlayer[row] as boolean;
    const radius = shot.radius[row] as number;
    let damage = shot.damage[row] as number;
    let ttl = (shot.ttl[row] as number) - 1;
    const ex = sim.projExtra.get(e);
    if (fromPlayer) damage = passDamage(sim, ex, kind, damage);
    const returning = fromPlayer && isReturning(ex);
    pos.x = position.x[row] as number;
    pos.z = position.z[row] as number;
    if (ex && !fromPlayer && !ex.by && world.has(ex.source as Entity))
      ex.by = describeEnemy(sim, ex.source as Entity);

    if (kind === 'canister') {
      const total = ex?.total ?? ENEMY.canisterSteps;
      const t = 1 - ttl / total;
      const sx = ex?.sx ?? pos.x;
      const sz = ex?.sz ?? pos.z;
      pos.x = sx + ((ex?.tx ?? pos.x) - sx) * t;
      pos.z = sz + ((ex?.tz ?? pos.z) - sz) * t;
      position.x[row] = pos.x;
      position.z[row] = pos.z;
      if (ttl > 0) {
        shot.ttl[row] = ttl;
        continue;
      }
      splatBlob(sim, pos.x, pos.z, ENEMY.canisterPool, Paint.OCHRE);
      if (pe) {
        const px = position.x[playerRow] as number;
        const pz = position.z[playerRow] as number;
        const inPool = strikeReaches(
          sim,
          shotThreat(e),
          { x: px, z: pz },
          (at) =>
            Math.hypot(at.x - pos.x, at.z - pos.z) <= ENEMY.canisterPool + playerR &&
            lineOfSight(sim.nav, sim.level, pos.x, pos.z, at.x, at.z),
        );
        if (inPool && !harnessBlocks(sim, pos.x, pos.z)) {
          const src = resolveEnemySource(ex);
          hurtPlayer(sim, damage, pos.x, pos.z, 0.4, src, {
            attackerLevel: ex?.level,
            gapLevel: ex?.gapLevel,
            cause: { kind: 'projectile', source: ex?.by ?? UNKNOWN },
            threat: shotThreat(e),
          });
        }
      }
      sim.projExtra.delete(e);
      e.destroy();
      removed = true;
      continue;
    }

    vel.x = velocity.x[row] as number;
    vel.z = velocity.z[row] as number;
    const home = returning && steerBack(sim, pos, vel);
    const travel = Math.hypot(vel.x, vel.z) * STEP_S;
    const n = Math.max(1, Math.ceil(travel / 0.25));
    const playerX = !fromPlayer && playerRow >= 0 ? (position.x[playerRow] as number) : 0;
    const playerZ = !fromPlayer && playerRow >= 0 ? (position.z[playerRow] as number) : 0;
    const startCell = cellAt(sim.nav, pos.x, pos.z);
    let dead = home || startCell < 0 || sim.level.tiles[startCell] === _TILE_WALL;
    for (let s = 0; s < n && !dead; s++) {
      pos.x += (vel.x * STEP_S) / n;
      pos.z += (vel.z * STEP_S) / n;
      const c = cellAt(sim.nav, pos.x, pos.z);
      if (c < 0 || sim.level.tiles[c] === _TILE_WALL) {
        if (fromPlayer && !returning && bounceShot(sim, ex, pos, vel, STEP_S / n)) {
          velocity.x[row] = vel.x;
          velocity.z[row] = vel.z;
          continue;
        }
        dead = true;
        break;
      }
      if (fromPlayer) {
        // Breakable props in reach (or occupying this blocked cell) take the hit;
        // piercing rounds shatter them without stopping or spending pierce.
        if (!propsReady) {
          props.fill(sim);
          propsReady = true;
          removed = false;
        }
        const piercing = (ex?.pierce ?? 0) > 0;
        const reach = _PROP_HIT_RADIUS + radius;
        const near = props.grid.near(pos.x, pos.z, Math.max(reach, CELL_SPAN) + 1e-6);
        for (let k = 0; k < near; k++) {
          const i = props.grid.hits[k] as number;
          const q = props.list[i] as Entity;
          if (!world.has(q) || ex?.hits.includes(q)) continue;
          const qx = props.grid.xs[i] as number;
          const qz = props.grid.zs[i] as number;
          const inReach = Math.hypot(qx - pos.x, qz - pos.z) <= reach;
          const sameBlockedCell = sim.nav.walk[c] !== 1 && cellAt(sim.nav, qx, qz) === c;
          if (inReach || sameBlockedCell) {
            removed = true;
            damageProp(sim, q, damage);
            if (piercing) {
              ex?.hits.push(q);
              continue;
            }
            dead = true;
            break;
          }
        }
        if (dead) break;
        if (
          hazardInReach(hazards, pos.x, pos.z, radius) &&
          strikeHazardAt(sim, pos.x, pos.z, radius, damage)
        ) {
          dead = true;
          break;
        }
        if (sim.nav.walk[c] !== 1) {
          dead = true;
          break;
        }
        if (!enemiesReady || stale) {
          enemies.fill(sim);
          enemiesReady = true;
          stale = false;
          removed = false;
        } else commitRemovals();
        let at = enemies.firstTouch(pos.x, pos.z, radius, ex?.hits);
        for (; at >= 0; at = enemies.nextTouch(at + 1, pos.x, pos.z, radius, ex?.hits)) {
          const t = enemies.list[at] as Entity;
          const tRow = (t as number) & 0xfffff;
          const tx = position.x[tRow] as number;
          const tz = position.z[tRow] as number;
          if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, tx, tz)) continue;
          if (shieldStops(sim, t, vel, ex?.stagger ?? 0)) {
            // shieldStops can call wakePack, promoting nearby peers and changing their Body.radius.
            stale = true;
            dead = true;
            break;
          }
          if (deflectsProjectile(sim, t, { projectile: e, damage, x: pos.x, z: pos.z, vel })) {
            ex?.hits.push(t);
            velocity.x[row] = vel.x;
            velocity.z[row] = vel.z;
            break;
          }
          const len = Math.hypot(vel.x, vel.z) || 1;
          const evStart = sim.events.length;
          enemyStore ??= getStore(world, Enemy);
          const wasAwake = Boolean(enemyStore.awake[tRow]);
          let hitDmg = damage;
          if (kind === 'round') {
            hitDmg *= roundScale(sim, enemyStore, tRow);
          }
          damageEnemy(sim, t, hitDmg, {
            crit: !returning,
            secondary: returning,
            dirX: vel.x / len,
            dirZ: vel.z / len,
            knockback: ex?.knockback ?? 0,
            stagger: ex?.stagger ?? 0,
            armorShare: ex?.armorShare,
            leech: true,
          });
          let shotHitCrit: boolean | null = null;
          let worldChanged = !wasAwake;
          const afterDamageEnd = sim.events.length;
          for (let ei = evStart; ei < afterDamageEnd; ei++) {
            const ev = sim.events[ei];
            if (!ev) continue;
            if (ev.type === 'hit' && ev.target === (t as number) && shotHitCrit === null) {
              shotHitCrit = ev.crit;
            } else if (
              ev.type === 'death' ||
              ev.type === 'explosion' ||
              ev.type === 'static' ||
              (ev.type === 'hit' && ev.target !== (t as number))
            ) {
              worldChanged = true;
            }
          }
          if (shotHitCrit !== null && !returning) {
            relicShotHit(sim, t, kind, { x: tx, z: tz }, shotHitCrit);
            for (let ei = afterDamageEnd; ei < sim.events.length; ei++) {
              const ev = sim.events[ei];
              if (!ev) continue;
              if (
                ev.type === 'death' ||
                ev.type === 'explosion' ||
                ev.type === 'static' ||
                (ev.type === 'hit' && ev.target !== (t as number))
              ) {
                worldChanged = true;
                break;
              }
            }
          }
          if (
            worldChanged ||
            sim.p.effects.has('opposite_poles') ||
            sim.p.effects.has('plotted_course') ||
            sim.p.effects.has('load_bearing_line') ||
            sim.p.effects.has('static_debt') ||
            !enemies.syncSingle(at, t)
          ) {
            stale = true;
          }
          if (ex) {
            ex.hits.push(t);
            if (ex.pierce > 0) {
              ex.pierce--;
              if (kind === 'round') damage *= RIFLE_STILL.piercedRoundScale;
              continue;
            }
          }
          dead = true;
          break;
        }
        if (!dead && sim.provingBay) {
          for (const target of sim.provingBay.targets) {
            if (ex?.provingHits?.includes(target.id)) continue;
            if ((target.x - pos.x) ** 2 + (target.z - pos.z) ** 2 > (target.radius + radius) ** 2) {
              continue;
            }
            hitProvingTarget(sim, target, damage, {
              crit: !returning,
              stagger: ex?.stagger ?? 0,
              leech: true,
            });
            if (ex) {
              if (!ex.provingHits) ex.provingHits = [];
              ex.provingHits.push(target.id);
              if (ex.pierce > 0) {
                ex.pierce--;
                if (kind === 'round') damage *= RIFLE_STILL.piercedRoundScale;
                continue;
              }
            }
            dead = true;
            break;
          }
        }
      } else if (pe) {
        if (sim.nav.walk[c] !== 1 || columnStops(sim, pos.x, pos.z, radius)) {
          dead = true;
          break;
        }
        if (
          (playerX - pos.x) ** 2 + (playerZ - pos.z) ** 2 <= (playerR + radius) ** 2 &&
          lineOfSight(sim.nav, sim.level, pos.x, pos.z, playerX, playerZ)
        ) {
          // Iframes let a zap pass through.
          if (
            harnessBlocks(sim, pos.x, pos.z) ||
            hurtPlayer(
              sim,
              damage,
              pos.x - vel.x,
              pos.z - vel.z,
              ex?.knockback ?? 0,
              resolveEnemySource(ex),
              {
                isProjectile: true,
                attackerLevel: ex?.level,
                gapLevel: ex?.gapLevel,
                cause: { kind: 'projectile', source: ex?.by ?? UNKNOWN },
                threat: shotThreat(e),
              },
            )
          )
            dead = true;
        } else if (
          dodgedFrom &&
          (dodgedFrom.x - pos.x) ** 2 + (dodgedFrom.z - pos.z) ** 2 <= (playerR + radius) ** 2 &&
          lineOfSight(sim.nav, sim.level, pos.x, pos.z, dodgedFrom.x, dodgedFrom.z)
        ) {
          creditDodge(sim, shotThreat(e));
        }
      }
    }
    const back = fromPlayer && (dead || ttl <= 0) ? turnBack(sim, ex, pos, vel) : null;
    if (back) {
      ({ damage, ttl } = back);
      velocity.x[row] = vel.x;
      velocity.z[row] = vel.z;
    } else if (dead || ttl <= 0) {
      sim.projExtra.delete(e);
      e.destroy();
      removed = true;
      continue;
    }
    shot.ttl[row] = ttl;
    shot.damage[row] = damage;
    position.x[row] = pos.x;
    position.z[row] = pos.z;
  }
  enemies.clear();
  props.clear();
}
