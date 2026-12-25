/** Offers lower graphics quality when the game stays slow. It only asks; the player decides. */
import type { TierName } from '../../engine/quality';
import { createSlowFrames } from '../../engine/slowFrames';
import type { HudState } from '../contracts/hudState';

/** Survives a reload of the tab, so one session is asked once. */
const ASKED_KEY = 'collex:slow-notice';

export interface SlowGame {
  /** Real-time loop only: how long the last frame took, and whether the game was played in it. */
  frame(ms: number, played: boolean): void;
}

/** A game at a third of its target needs a clear step, so everything above low goes to low. */
export function lowerTier(tier: TierName): 'low' | 'minimal' | null {
  if (tier === 'minimal') return null;
  return tier === 'low' ? 'minimal' : 'low';
}

type AskedStorage = Pick<Storage, 'getItem' | 'setItem'>;

function sessionStore(): AskedStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null; // blocked storage: asked once per page load
  }
}

export function createSlowGame(deps: {
  store: { setState(patch: Pick<HudState, 'slowGame'>): void };
  tier: TierName;
  /** Id of the running REVIEW jump. None touches storage; `slow-notice` shows the notice at once and every time. */
  review?: string | undefined;
  storage?: AskedStorage | null;
}): SlowGame {
  const show = deps.review === 'slow-notice';
  const storage = deps.review ? null : deps.storage === undefined ? sessionStore() : deps.storage;
  const slow = createSlowFrames();
  let asked = false;
  try {
    asked = storage?.getItem(ASKED_KEY) === '1';
  } catch {
    // See sessionStore().
  }
  return {
    frame(ms, played) {
      if (asked) return;
      if (!played) return slow.reset();
      if (!slow.frame(ms) && !show) return;
      asked = true;
      try {
        storage?.setItem(ASKED_KEY, '1');
      } catch {
        // See sessionStore().
      }
      deps.store.setState({ slowGame: { lower: lowerTier(deps.tier) } });
    },
  };
}
