/** The volley of a drafting drone in Sector IV: marked first, then three bolts where it was aimed. */
import type { Entity } from 'koota';
import { ACT4_ENEMY_ROSTER, evaluateAct4DraftingDroneVolley } from '../enemies/act4BleachRoster';
import type { EnemyKind } from '../level';
import { lineOfSight } from '../nav';
import { Velocity } from '../traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { enemyDamage } from './combat';
import { emit, type SimInternal } from './internal';
import { warnStepsAgainst } from './levelGap';
import { type AbilityBudget, canSpend, spawnHostileBolt, spend, toWorld } from './sectorBehaviourKit';

const MECHANIC = ACT4_ENEMY_ROSTER.drafting_drone.mechanic;
const SPREAD = MECHANIC.kind === 'drafting_suppression' ? MECHANIC.volleySpreadRad : 0;

export interface Volley {
  steps: number;
  readonly warnSteps: number;
  readonly damage: number;
  readonly angle: number;
  readonly arc: number;
  readonly bolts: ReturnType<typeof evaluateAct4DraftingDroneVolley>['projectiles'];
}

/** The part of a Sector IV enemy that the volley uses. */
interface VolleyDrone {
  readonly kind: EnemyKind;
  readonly floorDamage: number;
  readonly affix: { readonly scatterProjectiles: number } | null;
  readonly x: number;
  readonly z: number;
  readonly level: number;
  cooldown: number;
  volley: Volley | null;
}

interface VolleyZone {
  /** Bolts that must not split again. */
  readonly bolts: Set<Entity>;
  readonly volleys: AbilityBudget;
}

/** A stagger breaks a warned volley. */
export function stepVolley(
  sim: SimInternal,
  s: VolleyZone,
  e: Entity,
  st: VolleyDrone,
  pp: { x: number; z: number },
  dist: number,
  canAct: boolean,
  tick: number,
): void {
  if (!canAct) {
    if (st.volley) stopMarkedAbilities(sim, e);
    st.volley = null;
    return;
  }
  if (st.volley) {
    if (--st.volley.steps > 0) return;
    fireVolley(sim, s, e, st, st.volley, pp);
    st.volley = null;
    return;
  }
  const def = ACT4_ENEMY_ROSTER.drafting_drone;
  if (st.cooldown > 0 || dist > def.attackRange || !canSpend(s.volleys, tick)) return;
  if (!lineOfSight(sim.nav, sim.level, st.x, st.z, pp.x, pp.z)) return;
  const vel = sim.player?.get(Velocity) ?? { x: 0, z: 0 };
  const { projectiles: bolts, aimAngleRad } = evaluateAct4DraftingDroneVolley({
    droneX: st.x,
    droneY: st.z,
    playerX: pp.x,
    playerY: pp.z,
    playerVx: vel.x,
    playerVy: vel.z,
  });
  // The three bolts share the damage of one shot.
  const damage = (enemyDamage(st.kind, st.level, st.affix !== null) * st.floorDamage) / bolts.length;
  const steps = warnStepsAgainst(sim, e, damage, st.level);
  if (!startMarkedAbility(sim, e, steps)) return;
  spend(s.volleys, tick);
  st.cooldown = def.attackCooldown + steps;
  // The outside lanes can straddle ±π. The predicted aim is already their exact centre.
  const angle = toWorld(aimAngleRad);
  const arc = bolts.length * SPREAD;
  st.volley = { steps, warnSteps: steps, damage, bolts, angle, arc };
  emit(sim, {
    type: 'telegraph',
    entity: e as number,
    kind: st.kind,
    archetype: 'drafting_drone',
    x: st.x,
    z: st.z,
    angle,
    arc,
    range: def.attackRange,
    steps,
  });
}

function fireVolley(
  sim: SimInternal,
  s: VolleyZone,
  e: Entity,
  st: VolleyDrone,
  volley: Volley,
  pp: { x: number; z: number },
): void {
  for (const b of volley.bolts) {
    const bolt = spawnHostileBolt(sim, e, {
      x: b.x,
      z: b.y,
      angle: toWorld(b.angleRad),
      speed: b.speed,
      damage: volley.damage,
      radius: b.radius,
      ttl: b.remainingSteps,
    });
    if ((st.affix?.scatterProjectiles ?? 0) < 3) s.bolts.add(bolt);
  }
  emit(sim, {
    type: 'enemy_ability',
    archetype: 'drafting_drone',
    action: 'suppression_volley',
    x: st.x,
    z: st.z,
    tx: pp.x,
    tz: pp.z,
  });
}
