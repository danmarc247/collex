/** The barrage of an arbiter in Sector V: its shield breaks, it takes its turn, warns and fires. */
import type { Entity } from 'koota';
import { ACT5_ENEMY_ROSTER } from '../enemies/act5CollapseRoster';
import type { EnemyKind } from '../level';
import { Position } from '../traits';
import { startMarkedAbility } from './abilityTurns';
import { enemyDamage } from './combat';
import { emit, type SimInternal } from './internal';
import { warnStepsAgainst } from './levelGap';
import { spawnHostileBolt } from './sectorBehaviourKit';

/** Shortest warning; a hard barrage warns longer. */
export const BARRAGE_WARN_STEPS = 24;

const MECHANIC = ACT5_ENEMY_ROSTER.astrolabe_arbiter.mechanic;
if (MECHANIC.kind !== 'astrolabe_aegis') throw new Error('astrolabe_arbiter has no astrolabe_aegis mechanic');
const AEGIS = MECHANIC;

const ARBITER = ACT5_ENEMY_ROSTER.astrolabe_arbiter;
const FLIGHT_STEPS = Math.round((ARBITER.attackRange / AEGIS.barrageProjectileSpeed) * 60);
export const BARRAGE_LENGTH = (FLIGHT_STEPS * AEGIS.barrageProjectileSpeed) / 60 + ARBITER.projectileRadius;

export interface BarrageAim {
  readonly x: number;
  readonly z: number;
  readonly angle: number;
  readonly damage: number;
}

export function barrageAngle(aim: BarrageAim, index: number): number {
  return aim.angle - (index * Math.PI * 2) / AEGIS.barrageProjectileCount;
}

/** The part of a Sector V enemy that the barrage uses. */
interface BarrageArbiter extends BarrageState {
  readonly kind: EnemyKind;
  readonly floorDamage: number;
  readonly affix: object | null;
  readonly x: number;
  readonly z: number;
  readonly level: number;
}

export interface BarrageState {
  /** The shield broke; the barrage waits for its turn. */
  barrageAsked: boolean;
  barrageAim: BarrageAim | null;
  /** Steps until the barrage; 0 when none is coming. */
  barrageIn: number;
  /** Full length of that warning. */
  barrageWarnSteps: number;
}

export function stepBarrage(sim: SimInternal, e: Entity, st: BarrageArbiter): void {
  if (st.barrageIn > 0) {
    if (--st.barrageIn === 0 && st.barrageAim) {
      fireBarrage(sim, e, st.barrageAim);
      st.barrageAim = null;
    }
    return;
  }
  if (!st.barrageAsked) return;
  const damage = enemyDamage(st.kind, st.level, st.affix !== null) * st.floorDamage * AEGIS.barrageDamageMult;
  const steps = Math.max(BARRAGE_WARN_STEPS, warnStepsAgainst(sim, e, damage, st.level));
  if (!startMarkedAbility(sim, e, steps)) return;
  const pp = sim.player?.get(Position);
  st.barrageAim = { x: st.x, z: st.z, angle: pp ? Math.atan2(pp.x - st.x, pp.z - st.z) : 0, damage };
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

function fireBarrage(sim: SimInternal, e: Entity, aim: BarrageAim): void {
  for (let i = 0; i < AEGIS.barrageProjectileCount; i++) {
    spawnHostileBolt(sim, e, {
      x: aim.x,
      z: aim.z,
      angle: barrageAngle(aim, i),
      speed: AEGIS.barrageProjectileSpeed,
      damage: aim.damage,
      radius: ARBITER.projectileRadius,
      ttl: FLIGHT_STEPS,
    });
  }
  emit(sim, { type: 'enemy_ability', archetype: 'astrolabe_arbiter', action: 'barrage', x: aim.x, z: aim.z });
}
