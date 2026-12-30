/** Plays the trials of the Proving Bay with ordinary actions: it reads the floor marks like a player would. */
import type { SimInternal } from '../../../src/sim/create';
import { getActiveMarks, insideMark } from '../../../src/sim/systems/provingBay/trials/marks';
import { ringOf } from '../../../src/sim/systems/provingBay/trials/rooms';
import type { Actions } from '../../../src/sim/world/actions';
import { TRIAL_START_RING } from '../../../src/sim/world/provingTrials.data';
import { Player } from '../../../src/sim/world/traits';
import { actions, must, player, playerPos } from '../sim/helpers';

type Spot = { x: number; z: number };

export interface PilotHabits {
  /** Never dodges and never leaves a mark. */
  readonly careless?: boolean;
  /** How close counts as there. Keys know no half speed, so they need more room. */
  readonly near?: number;
}

function walkTo(from: Spot, to: Spot, near: number): Partial<Actions> {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d <= near) return {};
  // One step at full speed covers 0.13 m, so the last metre goes slower.
  const k = Math.min(1, d / 0.3) / d;
  return { moveX: dx * k, moveZ: dz * k };
}

const at = (centre: Spot, offset: Spot): Spot => ({ x: centre.x + offset.x, z: centre.z + offset.z });

/** Out of the mark on the side the hero already stands on, kept to the open floor west and south of the target. */
function clearOf(pos: Spot, centre: Spot, inMark: (spot: Spot) => boolean): Spot {
  const spots = [
    { x: -3.4, z: 3.4 },
    { x: -3.4, z: -1.8 },
    { x: -1.6, z: 3.6 },
    { x: 1.4, z: 3.4 },
    { x: -3.5, z: 1 },
    { x: -1.2, z: -2.2 },
  ].map((o) => at(centre, o));
  const free = spots.filter((s) => !inMark(s));
  free.sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z));
  return free[0] ?? pos;
}

/** What the pilot presses in this step. */
export function pilotTrial(sim: SimInternal, habits: PilotHabits = {}): Actions {
  const bay = must(sim.provingBay);
  const trial = bay.trial;
  const pos = playerPos(sim);
  const walk = (from: Spot, to: Spot) => walkTo(from, to, habits.near ?? 0.12);
  const aim = { aimX: bay.center.x, aimZ: bay.center.z };
  if (!trial) return actions(aim);
  if (trial.phase === 'waiting') return actions({ ...aim, ...walk(pos, at(bay.center, TRIAL_START_RING)) });
  // A dodge may end outside; the pause between rooms is the time to come back.
  if (trial.phase !== 'live') return actions({ ...aim, ...walk(pos, at(bay.center, { x: -1.2, z: 0.6 })) });
  const { room, beat } = must(ringOf(trial));
  const marks = getActiveMarks(trial, bay.center);
  const mine = marks.find((m) => insideMark(m, pos));
  const ready = must(player(sim).get(Player)).dodgeCooldown === 0;

  if (beat.do === 'dodge') {
    const mark = marks[0];
    const strike = room.strikes.find((s) => s.at + s.warn > trial.t) ?? room.strikes[0];
    const goal = mark ?? { ...at(bay.center, must(strike)), left: 999 };
    if (mark && !habits.careless && mark.left <= 4 && ready && insideMark(mark, pos))
      return actions({ ...aim, dodge: true, moveX: 0.7, moveZ: 0.7 });
    // A circle round the target is entered from the open side.
    const stand = strike && strike.x === 0 && strike.z === 0 ? at(bay.center, { x: -1.2, z: 0.6 }) : goal;
    return actions({ ...aim, ...walk(pos, stand) });
  }
  if (!habits.careless && mine && mine.left < 34) {
    if (mine.left <= 4 && ready) return actions({ ...aim, dodge: true, moveX: -0.7, moveZ: 0.7 });
    return actions({
      ...aim,
      ...walk(
        pos,
        clearOf(pos, bay.center, (s) => insideMark(mine, s)),
      ),
    });
  }
  const ring = must(ringOf(trial)).ring;
  const spot = ring ? at(bay.center, ring) : at(bay.center, { x: -1.2, z: 0.6 });
  // Waits outside a mark that covers the goal and is about to strike.
  if (!habits.careless && marks.some((m) => m.left < 34 && insideMark(m, spot))) return actions(aim);
  const go = walk(pos, spot);
  if (go.moveX !== undefined) return actions({ ...aim, ...go });
  if (beat.do === 'skill') return actions({ ...aim, skill1: trial.t % 12 === 0 });
  if (beat.do === 'weapon') return actions({ ...aim, attack: true });
  return actions(aim);
}
