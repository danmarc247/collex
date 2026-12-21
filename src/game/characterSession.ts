import {
  type CharacterSlot,
  createCharacterInSlot,
  getActiveSlot,
  loadRoster,
  type RosterStorageLike,
  recordSlotProgress,
  saveRoster,
} from './rosterStorage';

/** Which character the running game holds, and what the title screen's buttons may do with it. */

/** `run`: the loaded game is the right one. `reload`: load the page again for the chosen character. */
export type StartPlan = 'run' | 'reload';

export type StartRequest = 'prologue' | 'start' | 'deploy';

export interface CharacterSession {
  /** Decides whether the loaded game belongs to the slot chosen on the title screen. */
  plan(): StartPlan;
  /** The player starts playing: from here on the game may be saved. */
  begin(): void;
  /** Whether the loaded character has any progress: a save, or play since the page loaded. */
  hasProgress(): boolean;
  /** Slot that a save goes to, or `'none'` when the loaded character may not be saved. */
  saveTarget(): number | null | 'none';
  /** Keeps the level shown on the title screen current. Call only for the slot of `saveTarget()`. */
  recordProgress(progress: { unitLevel: number; sectorClearedCount: number }): void;
}

/** The slot the player chose; an empty roster gets its first character. */
function chosenSlot(storage?: RosterStorageLike | null): CharacterSlot | null {
  const roster = loadRoster(storage);
  const active = getActiveSlot(roster);
  if (active) return active;
  saveRoster(createCharacterInSlot(roster, 0), storage);
  // Read back: without working storage there is no slot.
  return getActiveSlot(loadRoster(storage));
}

/** Tells two characters apart that were created in the same slot, one after the other. */
const identity = (slot: CharacterSlot) => `${slot.id}|${slot.lastPlayedAt}`;

/**
 * The game is loaded once per page, for the slot active at that moment. The title screen can change
 * the slot afterwards, so starting must check that the loaded character is still the chosen one.
 */
export function createCharacterSession(opts: {
  readonly hasSave: boolean;
  readonly storage?: RosterStorageLike | null;
}): CharacterSession {
  const { storage } = opts;
  const bind = (slot: CharacterSlot) => ({ index: slot.slotIndex, identity: identity(slot) });
  const atLoad = getActiveSlot(loadRoster(storage));
  let loaded = atLoad ? bind(atLoad) : null;
  let playing = false;

  return {
    plan() {
      const slot = chosenSlot(storage);
      if (!slot) return 'run';
      if (!loaded && !opts.hasSave) loaded = bind(slot);
      return loaded?.index === slot.slotIndex && loaded.identity === identity(slot) ? 'run' : 'reload';
    },
    begin() {
      playing = true;
    },
    hasProgress: () => opts.hasSave || playing,
    saveTarget() {
      if (!playing) return 'none';
      const roster = loadRoster(storage);
      if (!loaded) return getActiveSlot(roster) ? 'none' : null;
      const slot = roster.slots[loaded.index];
      return slot && identity(slot) === loaded.identity ? loaded.index : 'none';
    },
    recordProgress(progress) {
      if (loaded) recordSlotProgress(loaded.index, progress, storage);
    },
  };
}

const START_KEY = 'collex:start-after-reload';

/** Reloads the page and starts the chosen character right away. */
export function reloadAndStart(request: StartRequest): void {
  try {
    window.sessionStorage.setItem(START_KEY, request);
  } catch {
    // Blocked storage: the player presses the button once more after the reload.
  }
  window.location.reload();
}

/** Returns the start asked for before the reload, once. */
export function takeStartRequest(): StartRequest | null {
  try {
    const value = window.sessionStorage.getItem(START_KEY);
    window.sessionStorage.removeItem(START_KEY);
    return value === 'prologue' || value === 'start' || value === 'deploy' ? value : null;
  } catch {
    return null;
  }
}
