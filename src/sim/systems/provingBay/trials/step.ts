/** One fixed step of a running trial. Runs after everything the hero did in this step. */

import type { ProvingBayState } from '../../../world/provingBay';
import type { TrialState } from '../../../world/provingTrials';
import {
  PROVING_TRIALS,
  TRIAL_RULES,
  TRIAL_START_RING,
  type TrialRoom,
} from '../../../world/provingTrials.data';
import { Health, Player, Position, Run } from '../../../world/traits';
import { getActiveChassisProfile } from '../../chassisProfiles';
import { emit, must, type SimInternal } from '../../internal';
import { isInsideProvingBay, selectProvingMode } from '../bay';
import { beatDone, dodgedThrough, readDeeds } from './beats';
import { borrow, fillUp } from './loan';
import { insideMark, markOf } from './marks';
import { rememberTrial } from './results';
import { roomOf } from './rooms';
import { endTrial, TRIAL_MODE } from './session';

const FAR = 1_000_000;

export function stepTrial(sim: SimInternal): void {
  const bay = sim.provingBay;
  const trial = bay?.trial;
  const pe = sim.player;
  if (!bay || !trial || !pe) return;
  if (must(sim.world.get(Run)).flow === 'dead' || getActiveChassisProfile(sim) !== trial.id) {
    endTrial(sim);
    return;
  }
  const pos = must(pe.get(Position));
  if (trial.phase === 'waiting') {
    if (
      Math.hypot(pos.x - bay.center.x - TRIAL_START_RING.x, pos.z - bay.center.z - TRIAL_START_RING.z) <=
      TRIAL_RULES.startRadius
    )
      begin(sim, bay, trial);
    return;
  }
  if (bay.mode !== TRIAL_MODE || strayed(bay, trial, pos)) {
    endTrial(sim);
    return;
  }
  trial.t++;
  if (trial.phase === 'cleared') {
    if (trial.t >= TRIAL_RULES.clearedSteps) enterRoom(trial, trial.room + 1);
    return;
  }
  const room = must(roomOf(trial));
  const live = trial.phase === 'live';
  const dodged = strikes(sim, bay, trial, room);
  if (trial.t >= room.cycle) {
    trial.t = 0;
    trial.phase = 'live';
  }
  if (!live || bay.trial !== trial) return;
  if (must(pe.get(Health)).hp <= 0) retry(sim, trial, pos);
  else advance(sim, bay, trial, room, dodged);
}

function begin(sim: SimInternal, bay: ProvingBayState, trial: TrialState): void {
  if (bay.mode !== TRIAL_MODE) selectProvingMode(bay, TRIAL_MODE);
  trial.loan = borrow(sim);
  enterRoom(trial, 0);
  cue(sim, 'begin', bay.center);
}

function enterRoom(trial: TrialState, room: number): void {
  Object.assign(trial, { phase: 'demo', room, t: 0, retries: 0 });
  trial.sinceInside = must(roomOf(trial)).strikes.map(() => FAR);
  startCount(trial);
}

function startCount(trial: TrialState): void {
  Object.assign(trial, { round: 0, beat: 0, held: 0, since: 0 });
}

/** A dodge is as long as the bay is wide, so a short time outside is forgiven. */
function strayed(bay: ProvingBayState, trial: TrialState, pos: { x: number; z: number }): boolean {
  if (isInsideProvingBay(bay, pos.x, pos.z)) {
    trial.outside = 0;
    return false;
  }
  trial.outside++;
  const { minX, maxX, minZ, maxZ } = bay.bounds;
  const away = Math.hypot(Math.max(minX - pos.x, 0, pos.x - maxX), Math.max(minZ - pos.z, 0, pos.z - maxZ));
  return trial.outside >= TRIAL_RULES.outsideSteps || away > TRIAL_RULES.outsideMetres;
}

/** Lands the strikes of this step. Returns whether the hero dodged through one. */
function strikes(sim: SimInternal, bay: ProvingBayState, trial: TrialState, room: TrialRoom): boolean {
  const pe = must(sim.player);
  const pos = must(pe.get(Position));
  let dodged = false;
  room.strikes.forEach((strike, i) => {
    const mark = markOf(strike, bay.center, trial.t);
    const inside = insideMark(mark, pos);
    trial.sinceInside[i] = inside ? 0 : (trial.sinceInside[i] ?? FAR) + 1;
    if (trial.t === strike.at) cue(sim, 'warn', mark);
    if (mark.left !== 0 || trial.phase === 'demo') return;
    cue(sim, 'strike', mark);
    const { iframes } = must(pe.get(Player));
    if (dodgedThrough(iframes, trial.sinceInside[i] ?? FAR)) dodged = true;
    else if (inside) hurt(sim, pos);
  });
  return dodged;
}

/** Takes training health directly: no armour, no passive and no relic is asked, and nothing is recorded. */
function hurt(sim: SimInternal, pos: { x: number; z: number }): void {
  if (sim.god) return;
  const pe = must(sim.player);
  const { hp, max } = must(pe.get(Health));
  const amount = max * TRIAL_RULES.hitShare;
  pe.set(Health, { hp: Math.max(0, hp - amount), max });
  emit(sim, {
    type: 'hit',
    target: pe as number,
    x: pos.x,
    z: pos.z,
    amount,
    crit: false,
    player: true,
    killed: false,
    environment: true,
  });
}

/** The same room again, in the same step. The strikes keep their beat, so no mark jumps. */
function retry(sim: SimInternal, trial: TrialState, pos: { x: number; z: number }): void {
  startCount(trial);
  trial.retries++;
  sim.p.stimSteps = 0;
  fillUp(sim);
  cue(sim, 'retry', pos);
}

function advance(
  sim: SimInternal,
  bay: ProvingBayState,
  trial: TrialState,
  room: TrialRoom,
  dodged: boolean,
): void {
  const pe = must(sim.player);
  const pos = must(pe.get(Position));
  const hero = { x: pos.x, z: pos.z, still: must(pe.get(Player)).stillSteps > 0 };
  const beat = must(room.beats[trial.beat]);
  trial.since++;
  if (!beatDone(trial, bay.center, hero, readDeeds(sim), dodged)) {
    if (beat.do === 'weapon' && trial.since > beat.within) {
      Object.assign(trial, { beat: 0, held: 0, since: 0 });
      cue(sim, 'slip', pos);
    }
    return;
  }
  Object.assign(trial, { beat: trial.beat + 1, held: 0, since: 0 });
  if (trial.beat < room.beats.length) {
    cue(sim, 'beat', pos);
    return;
  }
  trial.beat = 0;
  trial.round++;
  if (trial.round < room.rounds) {
    const P = must(pe.get(Player));
    pe.set(Player, { ...P, energy: P.energyMax });
    cue(sim, 'beat', pos);
    return;
  }
  if (trial.room + 1 < PROVING_TRIALS[trial.id].rooms.length) {
    Object.assign(trial, { phase: 'cleared', t: 0 });
    fillUp(sim);
    cue(sim, 'cleared', pos);
    return;
  }
  rememberTrial(sim, trial.id);
  endTrial(sim, 'done');
}

function cue(
  sim: SimInternal,
  name: Extract<SimInternal['events'][number], { type: 'trial' }>['cue'],
  { x, z }: { x: number; z: number },
): void {
  emit(sim, { type: 'trial', cue: name, x, z });
}
