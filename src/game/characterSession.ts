import type { ExtendedSaveData } from '../sim/save';
import {
  type CharacterSlot,
  getActiveSlot,
  loadRoster,
  type RosterStorageLike,
  recordSlotProgress,
} from './rosterStorage';
import { NEW_STORY, storeSave, storeSaveForSlot, storeStory } from './storage';

/** Which character the running game holds, and what the title screen's buttons may do with it. */

/** `run`: the loaded game is the right one. `reload`: load the page again for the chosen character. */
export type StartPlan = 'run' | 'reload' | 'empty';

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
  recordProgress(progress: {
    unitLevel: number;
    sectorClearedCount: number;
    chassisProfile?: CharacterSlot['chassisProfile'];
  }): void;
}

/** Tells two characters apart that were created in the same slot, one after the other. */
const identity = (slot: CharacterSlot) => `${slot.id}|${slot.lastPlayedAt}`;

/**
 * The game is loaded once per page, for the slot active at that moment. The title screen can change
 * the slot afterwards, so starting must check that the loaded character is still the chosen one.
 */
export function createCharacterSession(opts: {
  readonly hasSave: boolean;
  readonly loadedSlot?: CharacterSlot | null;
  /** Campaign fixtures use the pre-roster save key in test mode only. */
  readonly legacyFixture?: boolean;
  readonly storage?: RosterStorageLike | null;
}): CharacterSession {
  const { storage } = opts;
  const bind = (slot: CharacterSlot) => ({ index: slot.slotIndex, identity: identity(slot) });
  const atLoad = opts.loadedSlot === undefined ? getActiveSlot(loadRoster(storage)) : opts.loadedSlot;
  let loaded = atLoad ? bind(atLoad) : null;
  let firstSave = atLoad?.fresh === true;
  let playing = false;

  return {
    plan() {
      const slot = getActiveSlot(loadRoster(storage));
      if (!slot) return 'empty';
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
      if (!loaded) return opts.legacyFixture && !getActiveSlot(roster) ? null : 'none';
      const slot = roster.slots[loaded.index];
      return slot && identity(slot) === loaded.identity ? loaded.index : 'none';
    },
    takeFirstSave() {
      const first = firstSave;
      firstSave = false;
      return first;
    },
    recordProgress(progress) {
      if (!loaded) return;
      const slot = loadRoster(storage).slots[loaded.index];
      if (slot && identity(slot) === loaded.identity) recordSlotProgress(loaded.index, progress, storage);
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
  session.recordProgress({
    chassisProfile: save.chassisProfile,
    unitLevel: save.run.level,
    sectorClearedCount: save.run.sectorsCleared,
  });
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
export async function reloadAndStart(pendingSave: Promise<void>): Promise<void> {
  const slot = getActiveSlot(loadRoster());
  if (!slot) return;
  await pendingSave;
  const selected = getActiveSlot(loadRoster());
  if (!selected || identity(selected) !== identity(slot)) return;
  try {
    window.sessionStorage.setItem(START_KEY, identity(slot));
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
export function takeStartRequest(): boolean {
  try {
    const value = window.sessionStorage.getItem(START_KEY);
    window.sessionStorage.removeItem(START_KEY);
    const slot = getActiveSlot(loadRoster());
    return !!slot && value === identity(slot);
  } catch {
    return false;
  }
}
