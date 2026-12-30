/**
 * The three techniques. Each is an ability that elites have in one Sector, with its own floor marks and its
 * turn among the marked attacks. A rival uses it on a clock of its own, in every Zone.
 */
import type { Entity } from 'koota';
import { lineOfSight } from '../../world/nav';
import { stopMarkedAbilities } from '../abilityTurns';
import { type BarrageState, stepBarrage } from '../arbiterBarrage';
import { stepVolley, type Volley } from '../draftingVolley';
import type { SimInternal } from '../internal';
import { readSector3Behaviours } from '../sector3Behaviours';
import { readSector4Behaviours } from '../sector4Behaviours';
import { type AbilityBudget, createBudget } from '../sectorBehaviourKit';
import { INSPECTOR } from './inspectors.data';
import { type Leap, stepLeap } from './leap';
import type { Inspecting, InspectorTechnique } from './types';

export interface TechniqueState extends BarrageState {
  readonly id: InspectorTechnique;
  readonly volleys: AbilityBudget;
  volley: Volley | null;
  leap: Leap | null;
  /** Steps until it may use the technique again. */
  cooldown: number;
}

export const newTechnique = (id: InspectorTechnique): TechniqueState => ({
  id,
  volleys: createBudget(1, 1),
  volley: null,
  leap: null,
  barrageAsked: false,
  barrageAim: null,
  barrageIn: 0,
  barrageWarnSteps: 0,
  cooldown: INSPECTOR.graceSteps,
});

export const isUsing = (t: TechniqueState): boolean =>
  t.volley !== null || t.leap !== null || t.barrageIn > 0;

/** A stagger breaks off what was announced. */
export function breakOff(sim: SimInternal, e: Entity, t: TechniqueState): void {
  if (isUsing(t)) stopMarkedAbilities(sim, e);
  t.volley = null;
  t.leap = null;
  t.barrageAim = null;
  t.barrageAsked = false;
  t.barrageIn = 0;
}

/** One step of the technique. `ready`: a new use may be announced. */
export function stepTechnique(
  sim: SimInternal,
  t: TechniqueState,
  who: Inspecting,
  player: { x: number; z: number },
  ready: boolean,
  tick: number,
): void {
  const running = isUsing(t);
  if (!running && !ready) return;
  if (t.id === 'volley') volley(sim, t, who, player, tick);
  else if (t.id === 'barrage') barrage(sim, t, who, player, running);
  else stepLeap(sim, t, who, player);
  if (!running && isUsing(t)) t.cooldown = Math.max(t.cooldown, INSPECTOR.restSteps);
}

/** A single shot, never split again by what the elites of the Sector carry: it flies where it was marked. */
const PLAIN = { scatterProjectiles: 0 } as const;

function volley(
  sim: SimInternal,
  t: TechniqueState,
  who: Inspecting,
  player: { x: number; z: number },
  tick: number,
): void {
  const shooter = { ...who, affix: PLAIN, cooldown: t.cooldown, volley: t.volley };
  const bolts = (readSector3Behaviours(sim) ?? readSector4Behaviours(sim))?.bolts ?? new Set<Entity>();
  const dist = Math.hypot(player.x - who.x, player.z - who.z);
  stepVolley(sim, { bolts, volleys: t.volleys }, who.entity, shooter, player, dist, true, tick);
  t.cooldown = shooter.cooldown;
  t.volley = shooter.volley;
}

function barrage(
  sim: SimInternal,
  t: TechniqueState,
  who: Inspecting,
  player: { x: number; z: number },
  running: boolean,
): void {
  if (!running) {
    if (Math.hypot(player.x - who.x, player.z - who.z) > INSPECTOR.barrageRange) return;
    if (!lineOfSight(sim.nav, sim.level, who.x, who.z, player.x, player.z)) return;
    t.barrageAsked = true;
  }
  const { barrageAsked, barrageAim, barrageIn, barrageWarnSteps } = t;
  const arbiter = { ...who, affix: PLAIN, barrageAsked, barrageAim, barrageIn, barrageWarnSteps };
  stepBarrage(sim, who.entity, arbiter);
  t.barrageAsked = arbiter.barrageAsked;
  t.barrageAim = arbiter.barrageAim;
  t.barrageIn = arbiter.barrageIn;
  t.barrageWarnSteps = arbiter.barrageWarnSteps;
}
