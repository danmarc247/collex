import type { Entity, World } from 'koota';
import type { Sector2BossArchetypeContract } from '../../content/contracts';
import type { Act2AffixId, Act2EnemyKind } from '../../enemies/act2FoundryRoster';
import { Enemy } from '../../traits';
import type { EnemyAffixCategory, EnemyAffixId } from '../enemyAffixes';
import type { EnemyLevelRole } from '../enemyLevelScaling';
import type { SimInternal } from '../internal';

export interface EnemyLiveState {
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly role: EnemyLevelRole;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly affixHpMult: number;
  readonly affixDamageMult: number;
  readonly affixSpeedMult: number;
  readonly affixArmorBonus: number;
  readonly baseHpMult: number;
  readonly archetypeId?: Act2EnemyKind | Sector2BossArchetypeContract | 'understudy';
  readonly act2Affixes?: readonly Act2AffixId[];
  shieldPool?: number;
  maxShieldPool?: number;
  shieldRegenDelaySteps?: number;
  ferroArmor?: number;
  regenCooldownSteps?: number;
  arcChainCooldownSteps?: number;
  slamArmorShredSteps?: number;
}

const enemyLiveByWorld = new WeakMap<World, Map<Entity, EnemyLiveState>>();
const enemyBaseHpMultByWorld = new WeakMap<World, Map<Entity, number>>();

function getWorldLiveMap(world: World): Map<Entity, EnemyLiveState> {
  let map = enemyLiveByWorld.get(world);
  if (!map) {
    map = new Map<Entity, EnemyLiveState>();
    enemyLiveByWorld.set(world, map);
  }
  return map;
}

export function getWorldBaseHpMultMap(world: World): Map<Entity, number> {
  let map = enemyBaseHpMultByWorld.get(world);
  if (!map) {
    map = new Map<Entity, number>();
    enemyBaseHpMultByWorld.set(world, map);
  }
  return map;
}

/** Read a whole roster with one world lookup. The live map stays owned by combat. */
export function liveEnemies(world: World): ReadonlyMap<Entity, EnemyLiveState> | undefined {
  return enemyLiveByWorld.get(world);
}

export function getEnemyLiveState(world: World, e: Entity): EnemyLiveState | undefined {
  return enemyLiveByWorld.get(world)?.get(e);
}

export function setEnemyLiveState(world: World, e: Entity, state: EnemyLiveState): void {
  getWorldLiveMap(world).set(e, state);
}

export function getEnemyBaseHpMult(world: World, e: Entity): number {
  return enemyBaseHpMultByWorld.get(world)?.get(e) ?? 1;
}

export function clearEnemyLiveState(world: World, e: Entity): void {
  enemyLiveByWorld.get(world)?.delete(e);
  enemyBaseHpMultByWorld.get(world)?.delete(e);
}

/** Level an enemy fights at. */
export function enemyFightLevel(sim: SimInternal, e: Entity): number | undefined {
  if (!sim.world.has(e)) return undefined;
  return getEnemyLiveState(sim.world, e)?.spawnLevel ?? e.get(Enemy)?.level;
}
