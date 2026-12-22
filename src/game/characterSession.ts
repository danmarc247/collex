import type { ExtendedSaveData } from '../sim/save';
import {
  type CharacterSlot,
  createCharacterInSlot,
  getActiveSlot,
  loadRoster,
  type RosterStorageLike,
  recordSlotProgress,
  saveRoster,
} from './rosterStorage';
import { NEW_STORY, storeSave, storeSaveForSlot, storeStory } from './storage';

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
  /** True once: at the first save of a character that was created on the title screen. */
  takeFirstSave(): boolean;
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
  let firstSave = atLoad?.fresh === true;
  let playing = false;

  return {
    plan() {
      const slot = chosenSlot(storage);
      if (!slot) return 'run';
      // Only a new character may take over the empty game; a restored one has a save to load.
      if (!loaded && !opts.hasSave && slot.fresh === true) {
        loaded = bind(slot);
        firstSave = true;
      }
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
    takeFirstSave() {
      const first = firstSave;
      firstSave = false;
      return first;
    },
    recordProgress(progress) {
      if (loaded) recordSlotProgress(loaded.index, progress, storage);
    },
  };
}

// The narrator returns only changes. Keep unsaved story text for the next autosave.
const pendingStory = new WeakMap<CharacterSession, string>();

/**
 * Saves the running character: game state, title screen level and story. The narrator returns null when
 * nothing was told since its last save; the stored story then stays as it is.
 */
export async function persistCharacter(
  session: CharacterSession,
  data: () => ExtendedSaveData,
  narrator: { save(): string | null } | null | undefined,
): Promise<boolean | undefined> {
  const target = session.saveTarget();
  if (target === 'none') return;
  const save = data();
  const writes: Promise<boolean>[] = [target === null ? storeSave(save) : storeSaveForSlot(target, save)];
  session.recordProgress({ unitLevel: save.run.level, sectorClearedCount: save.run.sectorsCleared });
  // A slot can still hold the story of its last owner, so a new character's first save replaces it.
  const first = session.takeFirstSave();
  const story = narrator?.save() ?? (first ? NEW_STORY : pendingStory.get(session));
  if (story) {
    pendingStory.set(session, story);
    writes.push(
      storeStory(story, target).then((stored) => {
        if (stored && pendingStory.get(session) === story) pendingStory.delete(session);
        return stored;
      }),
    );
  }
  return (await Promise.all(writes)).every(Boolean);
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

/** True when this page load goes straight into a character, without the title screen. */
export function hasStartRequest(): boolean {
  try {
    return window.sessionStorage.getItem(START_KEY) !== null;
  } catch {
    return false;
  }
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
