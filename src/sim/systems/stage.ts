import type { Actions } from '../actions';
import { Clock, Enemy, Player, Position } from '../traits';
import { BARKS, STAGE } from '../tuning';
import { wakePack } from './combat';
import { emit, must, run, type SimInternal } from './internal';

/**
 * Hangar-00 stage director, deterministic and step-counted (design bible, section 8).
 *
 * - The cue: `STAGE.cueSteps` after entering, every actor wakes ("Roll the tape!").
 * - Phase 1, the Ensemble: the actors attack as ordinary enemies.
 * - Phase 2, the Unscripted Silence: each step without an attack adds to a quiet count (reset
 *   by any attack, or while the player is dead). From `STAGE.holdSteps` the actors lower their
 *   props and wait. At `STAGE.quietSteps` (8 seconds) the `collapse` event fires, once per visit,
 *   and the actors stay frozen in place for the rest of it.
 *
 * Runs after the player step (so a started attack counts) and before the enemy step.
 */
export function stageStep(sim: SimInternal, actions: Actions): void {
  const r = run(sim.world);
  if (r.scene !== 'hangar') return;
  const st = sim.stage;
  st.steps++;

  if (!st.cued && st.steps >= STAGE.cueSteps) {
    st.cued = true;
    const packs: number[] = [];
    for (const e of sim.world.query(Enemy)) {
      const E = must(e.get(Enemy));
      if (!E.awake && !packs.includes(E.pack)) packs.push(E.pack);
    }
    for (const pack of packs) wakePack(sim, pack);
    emit(sim, { type: 'bark', ...BARKS.cue });
    // The quiet window starts with the step after the cue.
    return;
  }

  if (st.collapsed) {
    holdActors(sim, Number.MAX_SAFE_INTEGER);
    return;
  }
  if (!st.cued) return;

  const pe = sim.player;
  const P = pe?.get(Player);
  if (!pe || !P || r.flow !== 'playing' || P.state === 'dead') {
    st.quiet = 0;
    return;
  }
  const attacking = actions.attack || P.state === 'attack';
  st.quiet = attacking ? 0 : st.quiet + 1;
  if (st.quiet >= STAGE.holdSteps) holdActors(sim, STAGE.holdPause);
  if (st.quiet >= STAGE.quietSteps) {
    st.collapsed = true;
    const p = must(pe.get(Position));
    holdActors(sim, Number.MAX_SAFE_INTEGER);
    emit(sim, { type: 'collapse', x: p.x, z: p.z, tick: sim.world.get(Clock)?.tick ?? 0 });
  }
}

/** Actors that are walking or waiting stop and wait `pause` more steps. Running strikes finish. */
function holdActors(sim: SimInternal, pause: number): void {
  for (const e of sim.world.query(Enemy)) {
    const E = must(e.get(Enemy));
    if (!E.awake || (E.state !== 'chase' && E.state !== 'idle')) continue;
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    ex.pause = Math.max(ex.pause, pause);
    if (E.state !== 'idle') {
      E.state = 'idle';
      E.stateSteps = 0;
      e.set(Enemy, E);
    }
  }
}

/** Steps of quiet so far and whether the collapse fired in this visit. For tests and the summary. */
export function stageState(sim: SimInternal): Readonly<SimInternal['stage']> {
  return sim.stage;
}
