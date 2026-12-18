import { Clock, Run } from '../traits';
import { RATING } from '../tuning';
import { clamp, emit, must, run, type SimInternal } from './internal';

export function addCompliance(sim: SimInternal, delta: number, reason: string): void {
  const r = run(sim.world);
  const before = Math.floor(r.compliance);
  r.compliance = clamp(r.compliance + delta, 0, 100);
  const after = Math.floor(r.compliance);
  sim.world.set(Run, r);
  if (after !== before) emit(sim, { type: 'compliance', delta: after - before, reason });
}

export function addFriction(sim: SimInternal, delta: number, reason: string): void {
  const r = run(sim.world);
  const before = r.friction;
  r.friction = clamp(r.friction + delta, 0, 100);
  sim.world.set(Run, r);
  if (r.friction !== before) emit(sim, { type: 'friction', delta: r.friction - before, reason });
}

/** Kill bookkeeping: counters, streak, Compliance and the Budget Cut cue. */
export function onKill(sim: SimInternal): void {
  const tick = must(sim.world.get(Clock)).tick;
  const r = run(sim.world);
  r.kills++;
  r.streak = tick - sim.lastKillTick <= RATING.streakWindow && r.streak > 0 ? r.streak + 1 : 1;
  r.streakSteps = RATING.streakWindow;
  sim.world.set(Run, r);
  sim.lastKillTick = tick;
  sim.noKillSteps = 0;
  sim.levelKills++;
  const mult = sim.p.effects.has('monochrome_bleach') ? RATING.bleachMult : 1;
  addCompliance(sim, (1 + r.streak / RATING.streakDiv) * mult, r.streak > 1 ? 'streak' : 'kill');
  sim.killTicks.push(tick);
  if (sim.killTicks.length > RATING.budgetCutKills) sim.killTicks.shift();
  if (
    sim.p.effects.has('budget_cut') &&
    sim.killTicks.length === RATING.budgetCutKills &&
    tick - (sim.killTicks[0] as number) <= RATING.budgetCutWindow
  ) {
    sim.fragileNext = true;
    sim.killTicks.length = 0;
  }
}

/** Per-step timers: streak lapse and Compliance decay. Stillness Friction lives in the player system. */
export function ratingStep(sim: SimInternal): void {
  const r = run(sim.world);
  if (r.streakSteps > 0) {
    r.streakSteps--;
    if (r.streakSteps === 0) r.streak = 0;
    sim.world.set(Run, r);
  }
  sim.noKillSteps++;
  if (sim.noKillSteps % RATING.decaySteps === 0 && r.compliance > 0) addCompliance(sim, -1, 'decay');
}
