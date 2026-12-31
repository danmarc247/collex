/** Nearest enemy, boss telegraph, item on the floor and incoming projectile. */

import type { Sim } from '../world/sim';
import { Drop, Enemy, Health, Inventory, Position, Projectile, Run } from '../world/traits';
import { improves, isGear } from './gear';
import {
  BOSS_TELEGRAPH_DODGE_RADIUS,
  COMBAT_ENGAGE_RADIUS,
  DROP_STALL_LIMIT,
  PICKUP_APPROACH_RADIUS,
  PROJECTILE_DODGE_RADIUS,
} from './limits.data';
import type { DropApproach } from './types';

export interface EnemyCandidate {
  entityId: number;
  x: number;
  z: number;
  dist: number;
  awake: boolean;
  windupOrStrike: boolean;
  isBoss: boolean;
}

function isBossEntity(sim: Sim, entityId: number, kind: string): boolean {
  return kind === 'understudy' || Boolean(sim.sector2EntityMeta?.[entityId]?.isBoss);
}

export function selectEnemy(
  sim: Sim,
  px: number,
  pz: number,
  seekEnemyId?: number,
  interruptRange = COMBAT_ENGAGE_RADIUS,
): EnemyCandidate | null {
  let sought: EnemyCandidate | null = null;
  let best: EnemyCandidate | null = null;
  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = e.get(Enemy);
    const p = e.get(Position);
    const h = e.get(Health);
    if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    const entityId = e as number;
    const nearer =
      !best || dist < best.dist - 1e-5 || (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId);
    if (nearer || entityId === seekEnemyId) {
      const candidate = {
        entityId,
        x: p.x,
        z: p.z,
        dist,
        awake: E.awake,
        windupOrStrike: E.state === 'windup' || E.state === 'strike',
        isBoss: isBossEntity(sim, entityId, E.kind),
      };
      if (nearer) best = candidate;
      if (entityId === seekEnemyId) sought = candidate;
    }
  }
  // A wall can make the Euclidean nearest pack alternate on every detour.
  // Yield when either wakes or the nearer one enters actual weapon range.
  if (sought && best && !sought.awake && !best.awake && best.dist > interruptRange) return sought;
  return best;
}

export function findBossTelegraphThreat(sim: Sim, px: number, pz: number): EnemyCandidate | null {
  let best: EnemyCandidate | null = null;
  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = e.get(Enemy);
    const p = e.get(Position);
    const h = e.get(Health);
    if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') continue;
    const entityId = e as number;
    if (!isBossEntity(sim, entityId, E.kind)) continue;
    if (E.state !== 'windup' && E.state !== 'strike') continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist > BOSS_TELEGRAPH_DODGE_RADIUS) continue;
    if (
      !best ||
      dist < best.dist - 1e-5 ||
      (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId)
    ) {
      best = {
        entityId,
        x: p.x,
        z: p.z,
        dist,
        awake: E.awake,
        windupOrStrike: true,
        isBoss: true,
      };
    }
  }
  return best;
}

export interface DropCandidate {
  entityId: number;
  x: number;
  z: number;
  dist: number;
  isItem: boolean;
}

export function findNearestItemDrop(
  sim: Sim,
  px: number,
  pz: number,
  approaches: ReadonlyMap<number, DropApproach>,
  appraisals?: Map<number, boolean>,
): DropCandidate | null {
  let best: DropCandidate | null = null;
  const bag = appraisals ? sim.world.get(Inventory) : undefined;
  for (const e of sim.world.query(Drop, Position)) {
    const d = e.get(Drop);
    const p = e.get(Position);
    if (!d || !p || d.what !== 'item' || !d.item) continue;
    // Leave room for later sectors. Value each candidate once per loadout.
    if (
      appraisals &&
      bag &&
      bag.items.length >= 5 &&
      (d.item.tier < 5 || (bag.items.length >= 26 && d.item.tier < 6))
    ) {
      const item = d.item;
      let useful = appraisals.get(item.id);
      if (useful === undefined) {
        useful =
          isGear(item) &&
          (!bag.equipped[item.kind] ||
            improves(
              bag.equipped,
              item,
              sim.world.get(Run)?.level ?? 1,
              bag.equipped.weapon?.weaponClass ?? 'baton',
            ));
        appraisals.set(item.id, useful);
      }
      if (!useful) continue;
    }
    const dist = Math.hypot(p.x - px, p.z - pz);
    const entityId = e as number;
    const approach = approaches.get(entityId);
    // Keep the drop in the world. Once an approach stalls out, only pick it up if it comes into immediate reach.
    if (approach && approach.stalled >= DROP_STALL_LIMIT && dist > PICKUP_APPROACH_RADIUS) continue;
    if (
      !best ||
      dist < best.dist - 1e-5 ||
      (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId)
    ) {
      best = { entityId, x: p.x, z: p.z, dist, isItem: true };
    }
  }
  return best;
}

export function findIncomingProjectileThreat(
  sim: Sim,
  px: number,
  pz: number,
): { x: number; z: number } | null {
  let bestDist = PROJECTILE_DODGE_RADIUS;
  let threat: { x: number; z: number } | null = null;
  for (const e of sim.world.query(Projectile, Position)) {
    const pr = e.get(Projectile);
    const p = e.get(Position);
    if (!pr || !p || pr.fromPlayer) continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist < bestDist) {
      bestDist = dist;
      threat = { x: p.x, z: p.z };
    }
  }
  return threat;
}
