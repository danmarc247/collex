/** Turns level-up events into the HUD line and the list of unlocks the player has yet to read. */
import { maxHpFor } from '../../sim/systems/rating';
import { weaponLevelMult } from '../../sim/systems/sheetNumbers';
import type { SimEvent } from '../../sim/world/events';
import type { LevelUpLine, UnlockInfo } from '../contracts/hudState';
import { describeUnlock } from './unlockText';

/** The line ends before the 2.5 s limit of the spec. */
export const LEVEL_UP_LINE_SECONDS = 2.4;

export interface LevelUpView {
  line: LevelUpLine | null;
  unlocks: readonly UnlockInfo[];
}

const EMPTY_UNLOCKS: readonly UnlockInfo[] = [];

export function createLevelUpFeed() {
  let character: object | null = null;
  let nextId = 1;
  let left = 0;
  let line: LevelUpLine | null = null;
  let unlocks: readonly UnlockInfo[] = EMPTY_UNLOCKS;
  const out: LevelUpView = { line: null, unlocks: EMPTY_UNLOCKS };

  return {
    /** `sim` identifies the character: its unlocks survive a new floor, another character starts empty. */
    read(sim: object, events: readonly SimEvent[], dt: number): LevelUpView {
      if (sim !== character) {
        character = sim;
        line = null;
        unlocks = EMPTY_UNLOCKS;
      }
      if (line) {
        left -= dt;
        if (left <= 0) line = null;
      }
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e?.type !== 'levelUp') continue;
        line = {
          id: nextId++,
          level: e.to,
          hp: maxHpFor(e.to, 0) - maxHpFor(e.from, 0),
          damagePct: Math.round(1000 * (weaponLevelMult(e.to) / weaponLevelMult(e.from) - 1)) / 10,
        };
        left = LEVEL_UP_LINE_SECONDS;
        const fresh = e.unlocks.map(describeUnlock).filter((u) => u !== null);
        if (fresh.length) unlocks = [...unlocks, ...fresh];
      }
      out.line = line;
      out.unlocks = unlocks;
      return out;
    },
  };
}
