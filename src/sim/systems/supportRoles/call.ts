/**
 * The caller: brings two normal enemies after a marked wind-up. A call that is stopped is used up, so
 * stopping it pays. Called enemies carry the `called` flag: no loot, no XP, no part of the clearance.
 */
import type { Entity } from 'koota';
import { SUPPORT, SUPPORT_KIND } from '../../enemies/supportRoles';
import { Body } from '../../traits';
import { moveCircle } from '../collide';
import { getEnemyBaseHpMult, spawnEnemy } from '../combat';
import type { EnemyRec } from '../enemies/shared';
import { emit, must, type SimInternal } from '../internal';
import type { SupportOf } from './state';

const { count, maxCalls, windupSteps, pauseSteps, range, spawnRadius } = SUPPORT.caller;

export const callsLeft = (st: SupportOf<'caller'>): boolean => st.calls < maxCalls;

/** Places left and right of the caller, moved along walls until a body fits. */
function spotsAround(sim: SimInternal, e: Entity, pos: { x: number; z: number }, facing: number) {
  const radius = must(e.get(Body)).radius;
  return Array.from({ length: count }, (_, i) => {
    const a = facing + Math.PI / 2 + (i / count) * Math.PI * 2;
    const spot = { x: pos.x, z: pos.z };
    moveCircle(sim.nav, spot, Math.sin(a) * spawnRadius, Math.cos(a) * spawnRadius, radius);
    return spot;
  });
}

/** Runs before the state machine. `sees`: the player is in sight, `dist` metres away. */
export function stepCaller(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  st: SupportOf<'caller'>,
  pos: { x: number; z: number },
  facing: number,
  dist: number,
  sees: boolean,
): void {
  const say = (action: 'call' | 'arrive' | 'cut') =>
    emit(sim, { type: 'support', role: 'caller', action, entity: e as number, x: pos.x, z: pos.z });
  if (st.callIn > 0) {
    if (E.state !== 'windup') {
      st.callIn = 0;
      st.spots = [];
      say('cut');
      return;
    }
    if (--st.callIn > 0) return;
    const ex = must(sim.enemyExtra.get(e));
    for (const spot of st.spots) {
      const helper = spawnEnemy(sim, SUPPORT_KIND, spot.x, spot.z, {
        pack: E.pack,
        elite: false,
        level: E.level,
        awake: true,
        angle: facing,
        hpMult: getEnemyBaseHpMult(sim.world, e),
        damageMult: ex.floorDamage,
      });
      must(sim.enemyExtra.get(helper)).called = true;
    }
    st.spots = [];
    E.state = 'chase';
    E.stateSteps = 0;
    say('arrive');
    return;
  }
  if (st.pause > 0) st.pause--;
  if (st.pause > 0 || !callsLeft(st) || E.state !== 'chase' || !sees || dist > range) return;
  st.calls++;
  st.pause = pauseSteps;
  st.callIn = windupSteps;
  st.spots = spotsAround(sim, e, pos, facing);
  E.state = 'windup';
  E.stateSteps = 0;
  say('call');
}
