import { RATING } from '../../sim/tuning';
import type { SimEvent } from '../../sim/world/events';
import type { ActionStamp } from '../contracts/hudState';

const DECK_WINDOW = 120;
type Streak = { readonly streak: number; readonly streakSteps: number };

/** Read-only presentation. The kill timer belongs to combat, the other clocks expire in HUD time measured in steps. */
export function createActionCombat() {
  let debris = 0,
    brokenUntil = 0,
    environment = 0,
    killUntil = 0,
    lastTick = -1;
  let previous: ActionStamp | null = null;
  function reset() {
    debris = brokenUntil = environment = killUntil = 0;
    lastTick = -1;
    previous = null;
  }
  function show(kind: ActionStamp['kind'], count: number, remaining: number) {
    if (previous?.kind === kind && previous.count === count && previous.remaining === remaining)
      return previous;
    previous = { kind, count, remaining };
    return previous;
  }
  return {
    reset,
    read(tick: number, events: readonly SimEvent[], run: Streak): ActionStamp | null {
      if (tick < lastTick) reset();
      if (tick !== lastTick) {
        lastTick = tick;
        if (tick >= brokenUntil) debris = 0;
        if (tick >= killUntil) environment = 0;
        for (const e of events) {
          if (e.type === 'propBreak') {
            debris++;
            brokenUntil = tick + DECK_WINDOW;
          } else if (e.type === 'hit' && e.environment && e.killed && !e.player) {
            environment++;
            killUntil = tick + DECK_WINDOW;
          }
        }
      }
      if (environment) return show('backfire', environment, (killUntil - tick) / DECK_WINDOW);
      if (debris >= 3) return show('wreckage', debris, (brokenUntil - tick) / DECK_WINDOW);
      const n = run.streak;
      if (n >= 3 && run.streakSteps > 0)
        return show(
          n >= 15 ? 'blackout' : n >= 10 ? 'rupture' : n >= 6 ? 'surge' : 'chain',
          n,
          Math.min(1, run.streakSteps / RATING.streakWindow),
        );
      previous = null;
      return null;
    },
  };
}
