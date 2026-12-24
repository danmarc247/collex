import type { Entity } from 'koota';
import { Tile } from '../level';
import { ENEMY, PROPS, RIFLE_STILL } from '../tuning';
import { Paint } from '../world/events';
import { cellAt } from '../world/nav';
import { Body, Enemy, Position, Projectile, PropEntity, Velocity } from '../world/traits';
import { damageEnemy, hitProvingTarget, hurtPlayer } from './combat';
import { deflectsProjectile } from './combatHooks';
import { describeEnemy } from './damageHistory';
import { FINALE_ARENA } from './finaleTuning';
import { strikeHazardAt } from './hazardStrikes';
import { must, type SimInternal } from './internal';
import { splatBlob } from './paint';
import { damageProp } from './props';
import { bounceShot, columnStops, harnessBlocks, relicShotHit } from './relics';
import { shieldStops } from './supportRoles';

const STEP_S = 1 / 60;

function sourceOf(sim: SimInternal, id: number): Entity | null {
  for (const e of sim.world.query(Enemy)) if ((e as number) === id) return e;
  return null;
}

function breakables(sim: SimInternal) {
  const out: { e: Entity; x: number; z: number; cell: number }[] = [];
  for (const e of sim.world.query(PropEntity, Position)) {
    const p = must(e.get(Position));
    out.push({ e, x: p.x, z: p.z, cell: cellAt(sim.nav, p.x, p.z) });
  }
  return out;
}

/** Moves projectiles, resolves hits against walls, bodies and props. */
export function projectileStep(sim: SimInternal): void {
  const pe = sim.player;
  let props: { e: Entity; x: number; z: number; cell: number }[] | null = null;
  for (const e of sim.world.query(Projectile, Position, Velocity)) {
    if (!sim.world.has(e)) continue;
    const pr = must(e.get(Projectile));
    const ex = sim.projExtra.get(e);
    const pos = must(e.get(Position));
    pr.ttl--;
    if (ex && !pr.fromPlayer && !ex.by && sim.world.has(ex.source as Entity))
      ex.by = describeEnemy(sim, ex.source as Entity);
    const cause = { kind: 'projectile', source: ex?.by ?? { id: 'unknown' } } as const;

    if (pr.kind === 'canister') {
      const total = ex?.total ?? ENEMY.canisterSteps;
      const t = 1 - pr.ttl / total;
      const sx = ex?.sx ?? pos.x;
      const sz = ex?.sz ?? pos.z;
      pos.x = sx + ((ex?.tx ?? pos.x) - sx) * t;
      pos.z = sz + ((ex?.tz ?? pos.z) - sz) * t;
      e.set(Position, pos);
      if (pr.ttl > 0) {
        e.set(Projectile, pr);
        continue;
      }
      splatBlob(sim, pos.x, pos.z, ENEMY.canisterPool, Paint.OCHRE);
      if (pe) {
        const pp = must(pe.get(Position));
        const r = must(pe.get(Body)).radius;
        const inPool = Math.hypot(pp.x - pos.x, pp.z - pos.z) <= ENEMY.canisterPool + r;
        if (inPool && !harnessBlocks(sim, pos.x, pos.z)) {
          hurtPlayer(sim, pr.damage, pos.x, pos.z, 0.4, null, {
            attackerLevel: ex?.level,
            gapLevel: ex?.gapLevel,
            cause,
          });
        }
      }
      sim.projExtra.delete(e);
      e.destroy();
      continue;
    }

    const vel = must(e.get(Velocity));
    const travel = Math.hypot(vel.x, vel.z) * STEP_S;
    const n = Math.max(1, Math.ceil(travel / 0.25));
    let dead = false;
    for (let s = 0; s < n && !dead; s++) {
      pos.x += (vel.x * STEP_S) / n;
      pos.z += (vel.z * STEP_S) / n;
      const c = cellAt(sim.nav, pos.x, pos.z);
      if (c < 0 || sim.level.tiles[c] === Tile.WALL) {
        if (pr.fromPlayer && bounceShot(sim, ex, pos, vel, STEP_S / n)) {
          e.set(Velocity, vel);
          continue;
        }
        dead = true;
        break;
      }
      if (pr.fromPlayer) {
        // Breakable props in reach (or occupying this blocked cell) take the hit;
        // piercing rounds shatter them without stopping or spending pierce.
        if (!props) props = breakables(sim);
        const piercing = (ex?.pierce ?? 0) > 0;
        for (const q of props) {
          if (!sim.world.has(q.e) || ex?.hits.includes(q.e)) continue;
          const inReach = Math.hypot(q.x - pos.x, q.z - pos.z) <= PROPS.hitRadius + pr.radius;
          const sameBlockedCell = sim.nav.walk[c] !== 1 && q.cell === c;
          if (inReach || sameBlockedCell) {
            damageProp(sim, q.e, pr.damage);
            if (piercing) {
              ex?.hits.push(q.e);
              continue;
            }
            dead = true;
            break;
          }
        }
        if (dead || strikeHazardAt(sim, pos.x, pos.z, pr.radius, pr.damage) || sim.nav.walk[c] !== 1) {
          dead = true;
          break;
        }
        for (const t of sim.world.query(Enemy, Position, Body)) {
          if (ex?.hits.includes(t)) continue;
          // An earlier kill of this round can splash a later entry to death.
          const tp = t.get(Position);
          const tr = t.get(Body)?.radius;
          if (!tp || tr === undefined) continue;
          if ((tp.x - pos.x) ** 2 + (tp.z - pos.z) ** 2 > (tr + pr.radius) ** 2) continue;
          if (shieldStops(sim, t, vel, ex?.stagger ?? 0)) {
            dead = true;
            break;
          }
          if (deflectsProjectile(sim, t, { projectile: e, damage: pr.damage, x: pos.x, z: pos.z, vel })) {
            ex?.hits.push(t);
            e.set(Velocity, vel);
            break;
          }
          const len = Math.hypot(vel.x, vel.z) || 1;
          let scale = 1;
          if (pr.kind === 'round') {
            const enemy = t.get(Enemy);
            if (enemy?.kind === 'understudy') scale = RIFLE_STILL.bossRoundScale;
            else if (enemy?.pack === FINALE_ARENA.operativePack && sim.level.zoneId === FINALE_ARENA.zoneId)
              scale = FINALE_ARENA.operativeRoundScale;
          }
          damageEnemy(sim, t, pr.damage * scale, {
            crit: true,
            dirX: vel.x / len,
            dirZ: vel.z / len,
            knockback: ex?.knockback ?? 0,
            stagger: ex?.stagger ?? 0,
            armorShare: ex?.armorShare,
            leech: true,
          });
          relicShotHit(sim, t, pr.kind, tp);
          if (ex) {
            ex.hits.push(t);
            if (ex.pierce > 0) {
              ex.pierce--;
              if (pr.kind === 'round') pr.damage *= RIFLE_STILL.piercedRoundScale;
              continue;
            }
          }
          dead = true;
          break;
        }
        if (!dead && sim.provingBay) {
          for (const target of sim.provingBay.targets) {
            if (ex?.provingHits?.includes(target.id)) continue;
            if ((target.x - pos.x) ** 2 + (target.z - pos.z) ** 2 > (target.radius + pr.radius) ** 2) {
              continue;
            }
            hitProvingTarget(sim, target, pr.damage, {
              crit: true,
              stagger: ex?.stagger ?? 0,
              leech: true,
            });
            if (ex) {
              if (!ex.provingHits) ex.provingHits = [];
              ex.provingHits.push(target.id);
              if (ex.pierce > 0) {
                ex.pierce--;
                if (pr.kind === 'round') pr.damage *= RIFLE_STILL.piercedRoundScale;
                continue;
              }
            }
            dead = true;
            break;
          }
        }
      } else if (pe) {
        if (sim.nav.walk[c] !== 1 || columnStops(sim, pos.x, pos.z, pr.radius)) {
          dead = true;
          break;
        }
        const pp = must(pe.get(Position));
        const r = must(pe.get(Body)).radius;
        if ((pp.x - pos.x) ** 2 + (pp.z - pos.z) ** 2 <= (r + pr.radius) ** 2) {
          // Iframes let a zap pass through.
          const src = ex && sim.p.effects.has('missed_mark') ? sourceOf(sim, ex.source) : null;
          if (
            harnessBlocks(sim, pos.x, pos.z) ||
            hurtPlayer(sim, pr.damage, pos.x - vel.x, pos.z - vel.z, ex?.knockback ?? 0, src, {
              isProjectile: true,
              attackerLevel: ex?.level,
              gapLevel: ex?.gapLevel,
              cause,
            })
          )
            dead = true;
        }
      }
    }
    if (dead || pr.ttl <= 0) {
      sim.projExtra.delete(e);
      e.destroy();
      continue;
    }
    e.set(Projectile, pr);
    e.set(Position, pos);
  }
}
