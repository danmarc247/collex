/** The chassis trial for the HUD: the card while one runs, and the offer at the console of Outpost-04. */

import { activeMarks, activeTrialOrder, getActiveChassisProfile } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import { PROVING_TRIALS } from '../../sim/world/provingTrials.data';
import type { Sim } from '../../sim/world/sim';
import type { TrialHudPhase, TrialHudState } from '../contracts/provingTrial';

/** Seconds the last word stays after a trial. */
const LAST_WORD = 4;
const NONE: TrialHudState['finished'] = Object.freeze([]);

export function createTrialFeed() {
  let shown: TrialHudState | null = null;
  let over: 'done' | 'left' | null = null;
  let overFor = 0;

  function reset(): void {
    shown = null;
    over = null;
  }

  /** Keeps the object while nothing changed, so the HUD does no work. */
  function publish(next: TrialHudState): TrialHudState {
    const keys = Object.keys(next) as (keyof TrialHudState)[];
    if (!shown || keys.some((key) => shown?.[key] !== next[key])) shown = Object.freeze(next);
    return shown;
  }

  return {
    reset,
    /** `offered` is true in the outpost whose bay has trials. */
    read(sim: Sim, events: readonly SimEvent[], dt: number, offered: boolean): TrialHudState | null {
      const bay = sim.provingBay;
      if (!offered || !bay) {
        reset();
        return null;
      }
      const trial = bay.trial ?? null;
      for (const e of events)
        if (e.type === 'trial' && (e.cue === 'done' || e.cue === 'left')) {
          over = e.cue;
          overFor = LAST_WORD;
        }
      overFor -= dt;
      if (trial || overFor <= 0) over = null;

      const id = trial?.id ?? getActiveChassisProfile(sim);
      const { rooms } = PROVING_TRIALS[id];
      const order = trial && activeTrialOrder(trial);
      const holds = order?.beat.do === 'hold' ? order.beat.steps : 0;
      let phase: TrialHudPhase = trial?.phase ?? over ?? 'off';
      if (trial && trial.outside > 0) phase = 'outside';
      return publish({
        id,
        phase,
        finished: sim.provingTrials ?? NONE,
        room: (trial?.room ?? 0) + 1,
        rooms: rooms.length,
        rounds: trial?.round ?? 0,
        roundsNeeded: order?.room.rounds ?? 0,
        beat: order?.beat.do ?? 'dodge',
        incoming: trial ? incoming(sim) : 0,
        held: holds ? Math.floor(((trial?.held ?? 0) / holds) * 10) : 0,
        retries: trial?.retries ?? 0,
      });
    },
  };
}

/** The next strike in thirds of its warning. */
function incoming(sim: Sim): TrialHudState['incoming'] {
  let next = 0;
  let fill = -1;
  for (const mark of activeMarks(sim))
    if (mark.left > 0 && mark.fill > fill) {
      fill = mark.fill;
      next = 3 - Math.min(2, Math.floor(mark.fill * 3));
    }
  return next as TrialHudState['incoming'];
}
