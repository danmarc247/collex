import { createRng, deriveSeed } from '../../sim/core';
import { starterInventory } from '../../sim/items';
import { type ExtendedSaveData, SAVE_VERSION } from '../../sim/save';
import { MAX_CURRENCY } from '../../sim/save/schemas/inventory';
import { CHASSIS_PROFILE_IDS, type ChassisProfileId } from '../../sim/systems';
import { getDefaultLocalStorage } from './browserStorage';
import {
  ACCOUNT_LEDGER_STORAGE_KEY,
  assertValidSlotIndex,
  type CharacterRosterState,
  type CharacterSlot,
  type CreateCharacterOptions,
  cloneSlot,
  createEmptyRoster,
  DEFAULT_CHASSIS_PROFILE,
  isValidSlotIndex,
  MAX_UNLOCKED_CODEX_IDS,
  normalizeActiveSlotIndex,
  normalizeCallsign,
  normalizeChassisProfile,
  normalizeRosterShape,
  ROSTER_SCHEMA_VERSION,
  ROSTER_STORAGE_KEY,
  type RosterBackupPart,
  RosterBackupSchema,
  RosterEnvelopeSchema,
  type RosterStorageLike,
  type SharedAccountLedger,
  SharedAccountLedgerSchema,
} from './rosterSchema';

export {
  ACCOUNT_LEDGER_STORAGE_KEY,
  type CharacterRosterState,
  type CharacterSlot,
  type CreateCharacterOptions,
  createEmptyRoster,
  DEFAULT_CHARACTER_CALLSIGN,
  DEFAULT_CHASSIS_PROFILE,
  MAX_CALLSIGN_LENGTH,
  MAX_CHARACTER_SLOTS,
  MAX_UNLOCKED_CODEX_IDS,
  ROSTER_SCHEMA_VERSION,
  ROSTER_STORAGE_KEY,
  type RosterBackupPart,
  type RosterStorageLike,
  type SharedAccountLedger,
  SharedAccountLedgerSchema,
} from './rosterSchema';

/** Builds a valid initial SaveData payload for a newly created operative slot. */
export function createDefaultSlotSaveData(seed = 7): ExtendedSaveData {
  const normalizedSeed = seed | 0;
  const loot = createRng(deriveSeed(normalizedSeed, 'loot'));
  return {
    v: SAVE_VERSION,
    seed: normalizedSeed,
    inventory: starterInventory(loot),
    run: {
      kills: 0,
      deaths: 0,
      sectorsCleared: 0,
      compliance: 100,
      friction: 0,
      fellFor: 0,
      level: 1,
      xp: 0,
    },
  };
}

/** Whether a roster was ever stored, also an empty or unreadable one. */
export function rosterExists(storage?: RosterStorageLike | null): boolean {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  try {
    return target ? target.getItem(ROSTER_STORAGE_KEY) !== null : true;
  } catch {
    return true;
  }
}

const rosterCache = new WeakMap<RosterStorageLike, { raw: string; state: CharacterRosterState }>();
let storageListenerBound = false;
function ensureRosterStorageListener(): void {
  if (storageListenerBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function')
    return;
  storageListenerBound = true;
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== null && e.key !== ROSTER_STORAGE_KEY) return;
    const def = getDefaultLocalStorage();
    if (def) rosterCache.delete(def);
  });
}

/** Fast read-only cached roster lookup keyed on the raw storage string (zero structuredClone). */
export function readRosterReadonly(storage?: RosterStorageLike | null): Readonly<CharacterRosterState> {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!target) return createEmptyRoster();
  ensureRosterStorageListener();
  let raw: string | null = null;
  try {
    raw = target.getItem(ROSTER_STORAGE_KEY);
  } catch {
    return createEmptyRoster();
  }
  if (raw === null || raw.trim() === '') {
    rosterCache.delete(target);
    return createEmptyRoster();
  }
  const hit = rosterCache.get(target);
  if (hit && hit.raw === raw) return hit.state;
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return createEmptyRoster('Corrupted roster data detected; initialized clean 6-slot roster.');
  }
  const parsed = RosterEnvelopeSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return createEmptyRoster('Incompatible roster schema version detected; safe reset ready.');
  }
  const slots = parsed.data.slots;
  const state: CharacterRosterState = {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: normalizeActiveSlotIndex(slots, parsed.data.activeSlotIndex),
    slots,
  };
  rosterCache.set(target, { raw, state });
  return state;
}

/** Loads the 6-slot roster from localStorage (Node/SSR safe and resilient to corrupt payloads). */
export function loadRoster(storage?: RosterStorageLike | null): CharacterRosterState {
  const cached = readRosterReadonly(storage);
  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: cached.activeSlotIndex,
    slots: cached.slots.map((slot) => (slot ? cloneSlot(slot) : null)),
    ...(cached.schemaWarning ? { schemaWarning: cached.schemaWarning } : {}),
  };
}

function persistRoster(
  roster: CharacterRosterState,
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  const normalized = normalizeRosterShape(roster);
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (target) {
    try {
      const raw = JSON.stringify(normalized);
      target.setItem(ROSTER_STORAGE_KEY, raw);
      rosterCache.set(target, { raw, state: normalizeRosterShape(normalized) });
    } catch {
      rosterCache.delete(target);
    }
  }
  return normalized;
}

/** Persists the 6-slot roster under the versioned localStorage key and returns the normalized state. */
export function saveRoster(
  roster: CharacterRosterState,
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  const normalized = normalizeRosterShape(roster);
  const existing = readRosterReadonly(storage);
  const mergedSlots = normalized.slots.map((slot, idx) => {
    const prev = existing.slots[idx];
    // Preserve `fresh: false` if an earlier storeSave() already persisted a save for this same
    // slot instance and the caller is saving a stale in-memory roster copy.
    if (
      slot &&
      prev &&
      slot.fresh === true &&
      prev.fresh === false &&
      slot.id === prev.id &&
      slot.lastPlayedAt === prev.lastPlayedAt
    ) {
      return {
        ...slot,
        fresh: false,
        unitLevel: Math.max(slot.unitLevel, prev.unitLevel),
        sectorClearedCount: Math.max(slot.sectorClearedCount, prev.sectorClearedCount),
      };
    }
    return slot;
  });
  return persistRoster(
    {
      schemaVersion: ROSTER_SCHEMA_VERSION,
      activeSlotIndex: normalized.activeSlotIndex,
      slots: mergedSlots,
    },
    storage,
  );
}

/** Resets the stored roster to 6 empty slots and clears any schema warning. */
export function resetRoster(storage?: RosterStorageLike | null): CharacterRosterState {
  return saveRoster(createEmptyRoster(), storage);
}

/** Purely creates a new character operative in an empty slot (0..5) and selects it as active. */
export function createCharacterInSlot(
  roster: CharacterRosterState,
  slotIndex: number,
  options: CreateCharacterOptions = {},
): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  if (roster.slots[slotIndex] !== null && roster.slots[slotIndex] !== undefined) {
    throw new Error(`Character slot ${slotIndex} is already occupied`);
  }

  const unitLevel =
    typeof options.unitLevel === 'number' && Number.isInteger(options.unitLevel) && options.unitLevel >= 1
      ? Math.min(99, options.unitLevel)
      : 1;
  const sectorClearedCount =
    typeof options.sectorClearedCount === 'number' &&
    Number.isInteger(options.sectorClearedCount) &&
    options.sectorClearedCount >= 0
      ? options.sectorClearedCount
      : 0;
  const defaultSeed = (slotIndex + 1) * 101;
  const saveData =
    options.saveData !== undefined
      ? options.saveData
        ? structuredClone(options.saveData)
        : null
      : createDefaultSlotSaveData(options.seed ?? defaultSeed);

  const slot: CharacterSlot = {
    slotIndex,
    id: (options.id ?? '').trim() || `slot_${slotIndex + 1}`,
    callsign: normalizeCallsign(options.callsign),
    chassisProfile: normalizeChassisProfile(options.chassisProfile),
    unitLevel,
    sectorClearedCount,
    lastPlayedAt: options.lastPlayedAt ?? new Date().toISOString(),
    saveData,
    fresh: options.fresh ?? true,
  };

  const nextSlots = roster.slots.map((entry, idx) =>
    idx === slotIndex ? slot : entry ? cloneSlot(entry) : null,
  );

  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: slotIndex,
    slots: nextSlots,
  };
}

/** Purely selects an occupied slot (0..5) as the active operative. */
export function selectActiveSlot(roster: CharacterRosterState, slotIndex: number): CharacterRosterState {
  if (!isValidSlotIndex(slotIndex) || !roster.slots[slotIndex]) {
    return roster;
  }
  const nextSlots = roster.slots.map((entry) => (entry ? cloneSlot(entry) : null));
  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: slotIndex,
    slots: nextSlots,
  };
}

/** Purely deletes an operative from slotIndex (0..5) and updates activeSlotIndex safely. */
export function deleteCharacterSlot(roster: CharacterRosterState, slotIndex: number): CharacterRosterState {
  if (!isValidSlotIndex(slotIndex)) {
    return roster;
  }
  const nextSlots = roster.slots.map((entry, idx) =>
    idx === slotIndex ? null : entry ? cloneSlot(entry) : null,
  );
  const nextActive =
    roster.activeSlotIndex === slotIndex
      ? normalizeActiveSlotIndex(nextSlots, null)
      : normalizeActiveSlotIndex(nextSlots, roster.activeSlotIndex);

  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: nextActive,
    slots: nextSlots,
  };
}

/** Returns the currently active CharacterSlot, or null when no occupied slot is selected. */
export function getActiveSlot(roster: CharacterRosterState): CharacterSlot | null {
  if (!isValidSlotIndex(roster.activeSlotIndex)) {
    return null;
  }
  return roster.slots[roster.activeSlotIndex] ?? null;
}

/** Loads the persisted roster and returns the active slot index (0..5), or null when none is active. */
export function getActiveRosterSlotIndex(storage?: RosterStorageLike | null): number | null {
  return readRosterReadonly(storage).activeSlotIndex;
}

/** Returns true when the given slot exists in the persisted roster and is marked freshly created. */
export function isSlotFreshlyCreated(slotIndex: number, storage?: RosterStorageLike | null): boolean {
  return isValidSlotIndex(slotIndex) && readRosterReadonly(storage).slots[slotIndex]?.fresh === true;
}

function setSlotFresh(
  slotIndex: number,
  fresh: boolean,
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  const roster = readRosterReadonly(storage);
  const slot = roster.slots[slotIndex];
  if (!slot || (slot.fresh === true) === fresh) return roster;
  const slots = roster.slots.map((entry, i) => (i === slotIndex && entry ? { ...entry, fresh } : entry));
  return persistRoster({ ...roster, slots }, storage);
}

/** Marks an occupied slot as freshly created so it will never inherit a legacy or stale save. */
export const markSlotFreshlyCreated = (slotIndex: number, storage?: RosterStorageLike | null) =>
  setSlotFresh(slotIndex, true, storage);

/** Clears the freshly-created flag on an occupied slot once its own run save has been persisted. */
export const markSlotHasSave = (slotIndex: number, storage?: RosterStorageLike | null) =>
  setSlotFresh(slotIndex, false, storage);

/** Copies a character’s class, level and cleared sectors into its slot, which the title screen shows. */
export function recordSlotProgress(
  slotIndex: number,
  progress: {
    readonly unitLevel: number;
    readonly sectorClearedCount: number;
    readonly chassisProfile?: ChassisProfileId;
  },
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  const roster = readRosterReadonly(storage);
  const existing = roster.slots[slotIndex];
  const { unitLevel, sectorClearedCount } = progress;
  const chassisProfile = progress.chassisProfile ?? existing?.chassisProfile ?? DEFAULT_CHASSIS_PROFILE;
  if (
    !existing ||
    (existing.chassisProfile === chassisProfile &&
      existing.unitLevel === unitLevel &&
      existing.sectorClearedCount === sectorClearedCount)
  ) {
    return roster;
  }
  const slots = roster.slots.map((s, i) =>
    i === slotIndex && s ? { ...s, unitLevel, sectorClearedCount, chassisProfile } : s,
  );
  return persistRoster({ ...roster, slots }, storage);
}

/**
 * Updates the active operative slot's Chassis Profile and immediately persists the roster
 * to localStorage. Returns the updated roster (or current loaded roster if no active slot
 * exists or the profileId is invalid).
 */
export function updateActiveSlotChassisProfile(
  profileId: ChassisProfileId,
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  const roster = loadRoster(storage);
  if (!CHASSIS_PROFILE_IDS.includes(profileId)) {
    return roster;
  }
  const active = getActiveSlot(roster);
  if (!active) {
    return roster;
  }
  const nextSlots = roster.slots.map((entry, idx) =>
    idx === active.slotIndex && entry
      ? {
          ...cloneSlot(entry),
          chassisProfile: profileId,
        }
      : entry
        ? cloneSlot(entry)
        : null,
  );
  return saveRoster(
    {
      schemaVersion: ROSTER_SCHEMA_VERSION,
      activeSlotIndex: active.slotIndex,
      slots: nextSlots,
    },
    storage,
  );
}

function normalizeNonNegativeInt(value: number): number {
  return !Number.isFinite(value) || value < 0 ? 0 : Math.min(MAX_CURRENCY, Math.floor(value));
}

function normalizeAccountLedger(ledger: SharedAccountLedger): SharedAccountLedger {
  const seen = new Set<string>();
  const unlockedCodexIds: string[] = [];
  for (const rawId of ledger.unlockedCodexIds) {
    if (unlockedCodexIds.length >= MAX_UNLOCKED_CODEX_IDS) break;
    const trimmed = rawId.trim().slice(0, 128);
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      unlockedCodexIds.push(trimmed);
    }
  }
  return {
    sharedScrip: normalizeNonNegativeInt(ledger.sharedScrip),
    sharedTape: normalizeNonNegativeInt(ledger.sharedTape),
    sharedRedactions: normalizeNonNegativeInt(ledger.sharedRedactions),
    unlockedCodexIds,
  };
}

/** Creates an empty account-wide shared ledger. */
export function createEmptyAccountLedger(): SharedAccountLedger {
  return { sharedScrip: 0, sharedTape: 0, sharedRedactions: 0, unlockedCodexIds: [] };
}

/** Loads the account-wide shared ledger from localStorage (Node/SSR safe and resilient to corrupt payloads). */
export function loadAccountLedger(storage?: RosterStorageLike | null): SharedAccountLedger {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!target) return createEmptyAccountLedger();
  let raw: string | null = null;
  try {
    raw = target.getItem(ACCOUNT_LEDGER_STORAGE_KEY);
  } catch {
    return createEmptyAccountLedger();
  }
  if (raw === null || raw.trim() === '') return createEmptyAccountLedger();
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return createEmptyAccountLedger();
  }
  const parsed = SharedAccountLedgerSchema.safeParse(parsedJson);
  return parsed.success ? normalizeAccountLedger(parsed.data) : createEmptyAccountLedger();
}

/** Persists the account-wide shared ledger under its versioned localStorage key. */
export function saveAccountLedger(
  ledger: SharedAccountLedger,
  storage?: RosterStorageLike | null,
): SharedAccountLedger {
  const normalized = normalizeAccountLedger(ledger);
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (target) {
    try {
      target.setItem(ACCOUNT_LEDGER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Blocked storage or quota exceeded: keep operating cleanly in memory.
    }
  }
  return normalized;
}

/** Reads the roster and the shared account ledger for a backup. */
export function readRosterBackupPart(storage?: RosterStorageLike | null): RosterBackupPart {
  return { roster: normalizeRosterShape(loadRoster(storage)), ledger: loadAccountLedger(storage) };
}

/** Validates the roster and ledger of a backup without storing anything; null when they do not fit. */
export function parseRosterBackupPart(raw: unknown): RosterBackupPart | null {
  const parsed = RosterBackupSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    roster: normalizeRosterShape({ ...parsed.data.roster }),
    ledger: normalizeAccountLedger(parsed.data.ledger),
  };
}

/** Replaces the stored roster and ledger. False when the storage did not take both; it then keeps the old ones. */
export function writeRosterBackupPart(part: RosterBackupPart, storage?: RosterStorageLike | null): boolean {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!target) return false;
  try {
    const before = [ROSTER_STORAGE_KEY, ACCOUNT_LEDGER_STORAGE_KEY].map((key) => ({
      key,
      value: target.getItem(key),
    }));
    persistRoster(part.roster, target);
    const ledger = saveAccountLedger(part.ledger, target);
    const names = (r: CharacterRosterState) => r.slots.map((s) => s && `${s.id}|${s.lastPlayedAt}`).join();
    const stored =
      names(loadRoster(target)) === names(part.roster) &&
      JSON.stringify(loadAccountLedger(target)) === JSON.stringify(ledger);
    if (stored) return true;
    for (const { key, value } of before) {
      if (value === null) target.removeItem?.(key);
      else target.setItem(key, value);
    }
  } catch {
    // Blocked storage took nothing, so there is nothing to put back.
  }
  return false;
}
