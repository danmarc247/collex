/** The leap: the hound's pounce of Sector V without the field it leaves. The landing is marked first. */
import { ACT5_ENEMY_ROSTER, evaluateAct5HoundPounce } from '../../enemies';
import { lineOfSight } from '../../world/nav';
import { Body, Position } from '../../world/traits';
import { startMarkedAbility } from '../abilityTurns';
import { moveCircle } from '../collide';
import { enemyDamage } from '../combat';
import { emit, type SimInternal } from '../internal';
import { warnStepsAgainst } from '../levelGap';
import { blowAround } from '../sectorBehaviourKit';
import { INSPECTOR } from './inspectors.data';
import type { Inspecting } from './types';

const HOUND = ACT5_ENEMY_ROSTER.void_fracture_hound;
const DAMAGE = HOUND.mechanic.kind === 'void_pounce_distortion' ? HOUND.mechanic.pounceDamageMult : 1;

export interface Leap {
  /** Steps until it lands. */
  steps: number;
  readonly x: number;
  readonly z: number;
}

export function stepLeap(
  sim: SimInternal,
  t: { leap: Leap | null; readonly cooldown: number },
  who: Inspecting,
  player: { x: number; z: number },
): void {
  const { entity: e } = who;
  const damage = enemyDamage(who.kind, who.level, true) * who.floorDamage * DAMAGE;
  const leap = t.leap;
  if (leap) {
    const at = { x: who.x, z: who.z };
    if (leap.steps <= INSPECTOR.leapSteps) {
      const share = 1 / leap.steps;
      const radius = e.get(Body)?.radius ?? 0.6;
      moveCircle(sim.nav, at, (leap.x - at.x) * share, (leap.z - at.z) * share, radius);
      e.set(Position, at);
    }
    if (--leap.steps > 0) return;
    t.leap = null;
    const reach = INSPECTOR.landingRadius + (sim.player?.get(Body)?.radius ?? 0.4);
    // The blow lands on the mark, also when a wall stopped the leap short of it.
    blowAround(sim, e, leap, reach, damage, HOUND.knockback, player);
    emit(sim, {
      type: 'enemy_ability',
      archetype: 'void_fracture_hound',
      action: 'pounce',
      x: leap.x,
      z: leap.z,
    });
    return;
  }
  if (!lineOfSight(sim.nav, sim.level, who.x, who.z, player.x, player.z)) return;
  const aim = evaluateAct5HoundPounce({
    houndId: String(e),
    houndX: who.x,
    houndY: who.z,
    targetX: player.x,
    targetY: player.z,
    pounceCooldownRemainingSteps: t.cooldown,
  });
  if (!aim.pounced) return;
  const steps = Math.max(
    HOUND.telegraphSteps + INSPECTOR.leapSteps,
    warnStepsAgainst(sim, e, damage, who.level),
  );
  if (!startMarkedAbility(sim, e, steps)) return;
  t.leap = { steps, x: aim.nextX, z: aim.nextY };
  emit(sim, {
    type: 'telegraph',
    entity: e as number,
    kind: who.kind,
    archetype: 'void_fracture_hound',
    x: aim.nextX,
    z: aim.nextY,
    angle: 0,
    arc: Math.PI * 2,
    range: INSPECTOR.landingRadius,
    steps,
  });
}
