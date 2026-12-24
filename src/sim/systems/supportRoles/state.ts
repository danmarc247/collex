/** Which enemies have a support role, and what each is doing. */
import type { Entity, World } from 'koota';
import { SUPPORT, type SupportRole, TURRET_STATS } from '../../enemies/supportRoles';
import { Health, Position } from '../../traits';
import type { EnemyStats } from '../../tuning';
import { createEnemyMap } from '../enemyMap';
import { must, type SimInternal } from '../internal';

interface Spot {
  readonly x: number;
  readonly z: number;
}

export type SupportState =
  | {
      readonly role: 'carrier';
      staggered: boolean;
      /** Tick at which the shield comes up again; 0 while it is up. */
      downUntil: number;
      /** Tick of the last shot it stopped. */
      blockedAt: number;
    }
  | { readonly role: 'turret'; readonly post: Spot }
  | {
      readonly role: 'repairer';
      /** The ally it repairs in this step. */
      ally: Entity | null;
      interrupted: number;
      /** Steps until it looks for a hurt ally, or checks its sight, again. */
      searchIn: number;
      lastHp: number;
    }
  | {
      readonly role: 'caller';
      calls: number;
      pause: number;
      /** Steps until the called enemies arrive; 0 when no call runs. */
      callIn: number;
      spots: readonly Spot[];
    };

export type SupportOf<R extends SupportRole> = Extract<SupportState, { role: R }>;

const states = createEnemyMap<SupportState>();

export const supportMap = (world: World) => states.get(world);
export const supportState = (world: World, e: Entity): SupportState | undefined => states.get(world)?.get(e);

function fresh(role: SupportRole, e: Entity): SupportState {
  switch (role) {
    case 'carrier':
      return { role, staggered: false, downUntil: 0, blockedAt: Number.NEGATIVE_INFINITY };
    case 'turret':
      return { role, post: { ...must(e.get(Position)) } };
    case 'repairer':
      return { role, ally: null, interrupted: 0, searchIn: 0, lastHp: must(e.get(Health)).hp };
    case 'caller':
      return { role, calls: 0, pause: SUPPORT.caller.firstCallSteps, callIn: 0, spots: [] };
  }
}

/** Gives an enemy that stands on its place a support role. */
export function setSupportRole(sim: SimInternal, e: Entity, role: SupportRole): void {
  states.ensure(sim.world).set(e, fresh(role, e));
}

/** No normal attack in the next step; it does not ask for a turn either (attackTurns.ts). */
export function holdAttack(E: { attackCooldown: number }): void {
  E.attackCooldown = Math.max(E.attackCooldown, 2);
}

/** A turret stays on its post, whatever hits or pushes it. */
export const isFixed = (world: World, e: Entity): boolean => supportState(world, e)?.role === 'turret';

/** Puts every turret back on its post after bodies pushed each other apart. */
export function holdPosts(sim: SimInternal): void {
  const map = supportMap(sim.world);
  if (!map) return;
  for (const [e, st] of map) if (st.role === 'turret') e.set(Position, { x: st.post.x, z: st.post.z });
}

/** Numbers of a role that does not fight like its body. */
export const supportStats = (world: World, e: Entity): EnemyStats | undefined =>
  isFixed(world, e) ? TURRET_STATS : undefined;
