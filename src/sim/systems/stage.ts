import type { Actions } from '../actions';
import { HANGAR } from '../level/hangar';
import { Clock, Corpse, Enemy, Facing, Interlocutor, Player, Position, PrevPosition } from '../traits';
import { BARKS, INTERLOCUTOR, STAGE } from '../tuning';
import { wakePack } from './combat';
import { emit, must, run, type SimInternal } from './internal';

/**
 * Hangar-00 stage director, deterministic and step-counted (design bible, section 8).
 *
 * - The Interlocutor sits on the chair (an entity with `Interlocutor`, not an Enemy: nothing can
 *   attack, wake or target him) and speaks a few lines before the cue (`INTERLOCUTOR.lines`).
 * - The cue: `STAGE.cueSteps` after entering, every actor wakes ("Roll the tape!"). Actors that woke
 *   early because the player walked up to them wait for it.
 * - Phase 1, the Ensemble: the actors attack as ordinary enemies.
 * - Phase 2, the Unscripted Silence: each step without an attack adds to a quiet count (reset
 *   by any attack, or while the player is dead). From `STAGE.easeSteps` the actors stop starting
 *   attacks and lower a raised prop; from `STAGE.holdSteps` they stop walking and wait. At
 *   `STAGE.quietSteps` (8 seconds) the `collapse` event fires, once per visit, and the actors stay
 *   frozen in place for the rest of it.
 * - Slain actors lie flat (`Corpse.flat`) and stay for the visit: no dissolve into foam.
 *
 * Runs after the player step (so a started attack counts) and before the enemy step.
 */
export function stageStep(sim: SimInternal, actions: Actions): void {
  const r = run(sim.world);
  if (r.scene !== 'hangar') return;
  const st = sim.stage;
  st.steps++;
  seatInterlocutor(sim);
  layCorpsesFlat(sim);
  if (!st.cued) speak(sim, st.steps);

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

  const pe = sim.player;
  const P = pe?.get(Player);
  if (!pe || !P || r.flow !== 'playing' || P.state === 'dead') {
    st.quiet = 0;
    return;
  }
  const attacking = actions.attack || P.state === 'attack';
  if (!st.cued) {
    // Before the cue the actors wait for their line, even when the player walked up to them.
    if (!attacking) holdActors(sim, STAGE.holdPause);
    return;
  }
  st.quiet = attacking ? 0 : st.quiet + 1;
  if (st.quiet === STAGE.holdSteps) {
    emit(sim, { type: 'bark', speaker: INTERLOCUTOR.speaker, line: INTERLOCUTOR.hold });
  }
  if (st.quiet >= STAGE.holdSteps) holdActors(sim, STAGE.holdPause);
  else if (st.quiet >= STAGE.easeSteps) easeActors(sim);
  if (st.quiet >= STAGE.quietSteps) {
    st.collapsed = true;
    const p = must(pe.get(Position));
    holdActors(sim, Number.MAX_SAFE_INTEGER);
    emit(sim, { type: 'collapse', x: p.x, z: p.z, tick: sim.world.get(Clock)?.tick ?? 0 });
  }
}

/** Spawns the Interlocutor on the chair on the first step of a visit, then turns him lazily. */
function seatInterlocutor(sim: SimInternal): void {
  let seat = null;
  for (const e of sim.world.query(Interlocutor, Position, Facing)) seat = e;
  if (!seat) {
    const x = HANGAR.chair.x + 0.5;
    const z = HANGAR.chair.y + 0.5;
    sim.world.spawn(Interlocutor, Position({ x, z }), PrevPosition({ x, z }), Facing({ angle: 0, prev: 0 }));
    return;
  }
  // A lazy spin on a rotating pedestal: deterministic, a full turn in about 25 seconds.
  const f = must(seat.get(Facing));
  seat.set(Facing, { angle: f.angle + INTERLOCUTOR.spin, prev: f.angle });
}

/** Speaks the line scheduled for this step, if any. */
function speak(sim: SimInternal, steps: number): void {
  const l = INTERLOCUTOR.lines.find((x) => x.at === steps);
  if (l) emit(sim, { type: 'bark', speaker: INTERLOCUTOR.speaker, line: l.line });
}

/**
 * Slain actors lie flat and stay: flagged here (the kill happens later in the step, so a fresh corpse
 * is flagged on the next one) and their dissolve timer is held above the view's dissolve span.
 */
function layCorpsesFlat(sim: SimInternal): void {
  for (const e of sim.world.query(Corpse)) {
    const c = must(e.get(Corpse));
    const steps = Math.max(c.steps, STAGE.corpseHold);
    if (c.flat && steps === c.steps) continue;
    e.set(Corpse, { ...c, flat: true, steps });
  }
}

/** Awake actors cancel a wind-up and start no new attack. Walking goes on. */
function easeActors(sim: SimInternal): void {
  for (const e of sim.world.query(Enemy)) {
    const E = must(e.get(Enemy));
    if (!E.awake || E.standIn) continue;
    if (E.state === 'windup') {
      E.state = 'chase';
      E.stateSteps = 0;
    }
    E.attackCooldown = Math.max(E.attackCooldown, 2);
    e.set(Enemy, E);
  }
}

/** Actors that are walking or waiting stop and wait `pause` more steps. Running strikes finish. */
function holdActors(sim: SimInternal, pause: number): void {
  for (const e of sim.world.query(Enemy)) {
    const E = must(e.get(Enemy));
    if (!E.awake || E.standIn) continue;
    // A raised prop comes down: the wind-up is cancelled.
    const lowered = E.state === 'windup';
    if (!lowered && E.state !== 'chase' && E.state !== 'idle') continue;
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
