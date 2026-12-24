import { Enemy } from '../world/traits';
import { registerAilmentCombatHooks } from './ailmentCombos';
import { checkBossPhase } from './combat/bossPhase';
import { bossEventIds, killEnemy } from './combat/death';
import { getEnemyLiveState } from './combat/enemyState';
import { wakePack } from './combat/spawn';
import { sectorIdentity } from './combatHooks';
import { registerEnemyDescription } from './damageHistory';
import { must } from './internal';

registerAilmentCombatHooks({ wakePack, killEnemy, checkBossPhase });
registerEnemyDescription((sim, e) => {
  const E = must(e.get(Enemy));
  const live = getEnemyLiveState(sim.world, e);
  const archetype = live?.archetypeId ?? sim.sector2EntityMeta?.[e as number]?.archetypeId;
  const boss = E.kind === 'understudy' ? bossEventIds(sim, e, archetype) : null;
  const own = sectorIdentity(sim, e);
  return {
    id: boss ? (boss.archetype ?? boss.kind) : (own?.archetype ?? archetype ?? E.kind),
    rank: boss ? 'boss' : E.elite ? 'elite' : 'normal',
    affixes: [...(live?.affixes ?? []), ...(live?.act2Affixes ?? []), ...(own?.affix ? [own.affix.id] : [])],
  };
});

export type { CombatAilmentOpts } from './ailmentOptions';
export { applyCombatAilmentToEnemy } from './combat/ailments';
export {
  ARMOR_SHRED_FACTOR,
  applyPlayerArmorShred,
  getPlayerArmorShredSteps,
  stepPlayerArmorShred,
} from './combat/armorShred';
export { corpseStep, killEnemy } from './combat/death';
export { damageEnemy } from './combat/enemyDamage';
export {
  type EnemyLiveState,
  enemyFightLevel,
  getEnemyBaseHpMult,
  getEnemyLiveState,
  setEnemyLiveState,
} from './combat/enemyState';
export { eventName } from './combat/eventName';
export {
  type HurtPlayerOpts,
  hurtPlayer,
} from './combat/playerDamage';
export { hitProvingTarget, type ProvingHitOpts } from './combat/proving';
export {
  elitePromotionChance,
  enemyDamage,
  enemyMaxHp,
  levelMult,
  type SpawnZoneBossAheadOptions,
  spawnEnemy,
  spawnZoneBossAheadOfPlayer,
  wakePack,
} from './combat/spawn';
export type { HitOpts } from './hitOpts';
