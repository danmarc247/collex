/** The barrage of an arbiter in Sector V: its shield breaks, it takes its turn, warns and fires. */
import type { Entity } from 'koota';
import { ACT5_ENEMY_ROSTER } from '../enemies/act5CollapseRoster';
import type { EnemyKind } from '../level';
import { Position } from '../traits';
import { startMarkedAbility } from './abilityTurns';
import { enemyDamage } from './combat';
import { minWarnSteps } from './hitLimits';
import { emit, type SimInternal } from './internal';
import { spawnHostileBolt, toWorld } from './sectorBehaviourKit';

/** Shortest warning; a hard barrage warns longer. */
export const BARRAGE_WARN_STEPS = 24;

const MECHANIC = ACT5_ENEMY_ROSTER.astrolabe_arbiter.mechanic;
if (MECHANIC.kind !== 'astrolabe_aegis') throw new Error('astrolabe_arbiter has no astrolabe_aegis mechanic');
const AEGIS = MECHANIC;

/** The part of a Sector V enemy that the barrage uses. */
interface BarrageArbiter {
  readonly kind: EnemyKind;
  readonly floorDamage: number;
  readonly affix: object | null;
  readonly x: number;
  readonly z: number;
  readonly level: number;
  /** The shield broke; the barrage waits for its turn. */
  barrageAsked: boolean;
  /** Steps until the barrage; 0 when none is coming. */
  barrageIn: number;
  /** Full length of that warning. */
  barrageWarnSteps: number;
}

export function stepBarrage(sim: SimInternal, e: Entity, st: BarrageArbiter): void {
  const damage = enemyDamage(st.kind, st.level, st.affix !== null) * st.floorDamage * AEGIS.barrageDamageMult;
  if (st.barrageAsked && st.barrageIn === 0) warnBarrage(sim, e, st, damage);
  else if (st.barrageIn > 0 && --st.barrageIn === 0) fireBarrage(sim, e, st, damage);
}

function warnBarrage(sim: SimInternal, e: Entity, st: BarrageArbiter, damage: number): void {
  const steps = Math.max(BARRAGE_WARN_STEPS, minWarnSteps(damage, st.level));
  if (!startMarkedAbility(sim, e, steps)) return;
  st.barrageAsked = false;
  st.barrageIn = steps;
  st.barrageWarnSteps = steps;
  emit(sim, {
    type: 'telegraph',
    entity: e as number,
    kind: st.kind,
    archetype: 'astrolabe_arbiter',
    x: st.x,
    z: st.z,
    angle: 0,
    arc: Math.PI * 2,
    range: 2,
    steps,
  });
}

function fireBarrage(sim: SimInternal, e: Entity, st: BarrageArbiter, damage: number): void {
  const pp = sim.player?.get(Position) ?? { x: st.x, z: st.z + 1 };
  const base = Math.atan2(pp.z - st.z, pp.x - st.x);
  for (let i = 0; i < AEGIS.barrageProjectileCount; i++) {
    spawnHostileBolt(sim, e, {
      x: st.x,
      z: st.z,
      angle: toWorld(base + (i * Math.PI * 2) / AEGIS.barrageProjectileCount),
      speed: AEGIS.barrageProjectileSpeed,
      damage,
      radius: ACT5_ENEMY_ROSTER.astrolabe_arbiter.projectileRadius,
      ttl: Math.round((ACT5_ENEMY_ROSTER.astrolabe_arbiter.attackRange / AEGIS.barrageProjectileSpeed) * 60),
    });
  }
  emit(sim, { type: 'enemy_ability', archetype: 'astrolabe_arbiter', action: 'barrage', x: st.x, z: st.z });
}
