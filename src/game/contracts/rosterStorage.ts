import { z } from 'zod';
import { starterInventory } from '../../sim/items';
import { createRng, deriveSeed } from '../../sim/rng';
import { type ExtendedSaveData, parseSave, SAVE_VERSION } from '../../sim/save';
import {
  CHASSIS_PROFILE_IDS,
  type ChassisProfileId,
  ChassisProfileIdSchema,
} from '../../sim/systems/chassisProfiles';

/** Fixed number of operative slots supported in local roster storage. */
export const MAX_CHARACTER_SLOTS = 6;
/** Versioned localStorage key for the 6-slot character roster. */
export const ROSTER_STORAGE_KEY = 'collex.roster.v1';
/** Versioned localStorage key for the account-wide shared ledger. */
export const ACCOUNT_LEDGER_STORAGE_KEY = 'collex.account.ledger.v1';
/** Envelope schema version for early-dev adaptive schema validation. */
export const ROSTER_SCHEMA_VERSION = 1;
/** Backup envelope version for full roster + shared account ledger JSON exports. */
export const ROSTER_BACKUP_VERSION = 1;
export const DEFAULT_CHARACTER_CALLSIGN = 'K-04';
export const DEFAULT_CHASSIS_PROFILE: ChassisProfileId = 'vanguard_breacher';
export const MAX_CALLSIGN_LENGTH = 24;

export interface RosterStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface CharacterSlot {
  slotIndex: number;
  id: string;
  callsign: string;
  chassisProfile: ChassisProfileId;
  unitLevel: number;
  sectorClearedCount: number;
  lastPlayedAt: string;
  saveData: ExtendedSaveData | null;
  /** True when newly created and not yet persisted with an IndexedDB run save. */
  fresh?: boolean;
}

export interface CharacterRosterState {
  schemaVersion: number;
  activeSlotIndex: number | null;
  slots: (CharacterSlot | null)[];
  schemaWarning?: string;
}

export interface SharedAccountLedger {
  sharedScrip: number;
  sharedTape: number;
  sharedRedactions: number;
  unlockedCodexIds: string[];
}

export interface RosterBackupPayload {
  version: number;
  roster: CharacterRosterState;
  ledger: SharedAccountLedger;
}

export interface CreateCharacterOptions {
  id?: string;
  callsign?: string;
  chassisProfile?: ChassisProfileId;
  unitLevel?: number;
  sectorClearedCount?: number;
  lastPlayedAt?: string;
  seed?: number;
  saveData?: ExtendedSaveData | null;
  fresh?: boolean;
}

const SavePayloadSchema: z.ZodType<ExtendedSaveData | null> = z
  .unknown()
  .nullable()
  .transform((val, ctx) => {
    if (val === null) return null;
    const parsed = parseSave(val);
    if (!parsed) {
      ctx.addIssue({ code: 'custom', message: 'Invalid slot saveData payload' });
      return z.NEVER;
    }
    return parsed;
  });

const CharacterSlotSchema: z.ZodType<CharacterSlot> = z.object({
  slotIndex: z
    .number()
    .int()
    .min(0)
    .max(MAX_CHARACTER_SLOTS - 1),
  id: z.string().trim().min(1).max(64),
  callsign: z.string().trim().min(1).max(MAX_CALLSIGN_LENGTH),
  chassisProfile: ChassisProfileIdSchema,
  unitLevel: z.number().int().min(1).max(99),
  sectorClearedCount: z.number().int().min(0),
  lastPlayedAt: z.string().min(1),
  saveData: SavePayloadSchema,
  fresh: z.boolean().optional(),
});

const RosterEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(ROSTER_SCHEMA_VERSION),
    activeSlotIndex: z
      .number()
      .int()
      .min(0)
      .max(MAX_CHARACTER_SLOTS - 1)
      .nullable(),
    slots: z.array(CharacterSlotSchema.nullable()).length(MAX_CHARACTER_SLOTS),
  })
  .refine((env) => env.slots.every((slot, idx) => slot === null || slot.slotIndex === idx), {
    message: 'slot.slotIndex must match its array index',
  });

export const SharedAccountLedgerSchema: z.ZodType<SharedAccountLedger> = z.object({
  sharedScrip: z.number().int().min(0),
  sharedTape: z.number().int().min(0),
  sharedRedactions: z.number().int().min(0),
  unlockedCodexIds: z.array(z.string().trim().min(1).max(128)),
});

const RosterBackupSchema = z.object({
  version: z.literal(ROSTER_BACKUP_VERSION),
  roster: RosterEnvelopeSchema,
  ledger: SharedAccountLedgerSchema,
});

function getDefaultLocalStorage(): RosterStorageLike | null {
  try {
    if (typeof globalThis === 'undefined') {
      return null;
    }
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    // In Node 22+, globalThis.localStorage is a getter that warns unless --localstorage-file is set.
    if (typeof window === 'undefined' && !desc?.value) {
      return null;
    }
    const store =
      (typeof window !== 'undefined' ? window.localStorage : undefined) ?? globalThis.localStorage;
    if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
      return null;
    }
    return store;
  } catch {
    return null;
  }
}

function assertValidSlotIndex(slotIndex: number): void {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CHARACTER_SLOTS) {
    throw new RangeError(`slotIndex must be an integer between 0 and ${MAX_CHARACTER_SLOTS - 1}`);
  }
}

function isValidSlotIndex(slotIndex: number | null | undefined): slotIndex is number {
  return (
    typeof slotIndex === 'number' &&
    Number.isInteger(slotIndex) &&
    slotIndex >= 0 &&
    slotIndex < MAX_CHARACTER_SLOTS
  );
}

function normalizeCallsign(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().slice(0, MAX_CALLSIGN_LENGTH);
  return trimmed.length > 0 ? trimmed : DEFAULT_CHARACTER_CALLSIGN;
}

function normalizeChassisProfile(profile: ChassisProfileId | undefined): ChassisProfileId {
  if (profile && CHASSIS_PROFILE_IDS.includes(profile)) {
    return profile;
  }
  return DEFAULT_CHASSIS_PROFILE;
}

function normalizeActiveSlotIndex(
  slots: readonly (CharacterSlot | null)[],
  candidate: number | null,
): number | null {
  if (isValidSlotIndex(candidate) && slots[candidate] !== null) {
    return candidate;
  }
  const firstOccupied = slots.findIndex((s) => s !== null);
  return firstOccupied >= 0 ? firstOccupied : null;
}

function cloneSlot(slot: CharacterSlot): CharacterSlot {
  return {
    ...slot,
    saveData: slot.saveData ? structuredClone(slot.saveData) : null,
  };
}

function normalizeRosterShape(roster: CharacterRosterState): CharacterRosterState {
  const slots: (CharacterSlot | null)[] = Array.from({ length: MAX_CHARACTER_SLOTS }, (_, idx) => {
    const entry = roster.slots[idx] ?? null;
    if (!entry) return null;
    return {
      ...cloneSlot(entry),
      slotIndex: idx,
    };
  });
  const activeSlotIndex = normalizeActiveSlotIndex(slots, roster.activeSlotIndex);
  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex,
    slots,
  };
}

/** Creates an empty 6-slot roster state. */
export function createEmptyRoster(schemaWarning?: string): CharacterRosterState {
  const state: CharacterRosterState = {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: null,
    slots: Array.from({ length: MAX_CHARACTER_SLOTS }, () => null),
  };
  if (schemaWarning) {
    state.schemaWarning = schemaWarning;
  }
  return state;
}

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
      bestDepth: 0,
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

/** Loads the 6-slot roster from localStorage (Node/SSR safe and resilient to corrupt payloads). */
export function loadRoster(storage?: RosterStorageLike | null): CharacterRosterState {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!target) {
    return createEmptyRoster();
  }

  let raw: string | null = null;
  try {
    raw = target.getItem(ROSTER_STORAGE_KEY);
  } catch {
    return createEmptyRoster();
  }

  if (raw === null || raw.trim() === '') {
    return createEmptyRoster();
  }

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

  const slots = parsed.data.slots.map((slot) => (slot ? cloneSlot(slot) : null));
  const activeSlotIndex = normalizeActiveSlotIndex(slots, parsed.data.activeSlotIndex);

  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex,
    slots,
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
      target.setItem(ROSTER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Blocked storage or quota exceeded: keep operating cleanly in memory.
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
  const existing = loadRoster(storage);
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
  return loadRoster(storage).activeSlotIndex;
}

/** Returns true when the given slot exists in the persisted roster and is marked freshly created. */
export function isSlotFreshlyCreated(slotIndex: number, storage?: RosterStorageLike | null): boolean {
  if (!isValidSlotIndex(slotIndex)) {
    return false;
  }
  return loadRoster(storage).slots[slotIndex]?.fresh === true;
}

/** Marks an occupied slot as freshly created so it will never inherit a legacy or stale save. */
export function markSlotFreshlyCreated(
  slotIndex: number,
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  const roster = loadRoster(storage);
  const existing = roster.slots[slotIndex];
  if (!existing || existing.fresh === true) {
    return roster;
  }
  const nextSlots = roster.slots.map((entry, idx) =>
    idx === slotIndex && entry
      ? {
          ...cloneSlot(entry),
          fresh: true,
        }
      : entry
        ? cloneSlot(entry)
        : null,
  );
  return persistRoster(
    {
      schemaVersion: ROSTER_SCHEMA_VERSION,
      activeSlotIndex: roster.activeSlotIndex,
      slots: nextSlots,
    },
    storage,
  );
}

/** Clears the freshly-created flag on an occupied slot once its own run save has been persisted. */
export function markSlotHasSave(slotIndex: number, storage?: RosterStorageLike | null): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  const roster = loadRoster(storage);
  const existing = roster.slots[slotIndex];
  if (existing?.fresh !== true) {
    return roster;
  }
  const nextSlots = roster.slots.map((entry, idx) =>
    idx === slotIndex && entry
      ? {
          ...cloneSlot(entry),
          fresh: false,
        }
      : entry
        ? cloneSlot(entry)
        : null,
  );
  return persistRoster(
    {
      schemaVersion: ROSTER_SCHEMA_VERSION,
      activeSlotIndex: roster.activeSlotIndex,
      slots: nextSlots,
    },
    storage,
  );
}

/** Copies a character's level and cleared sectors into its slot, which the title screen shows. */
export function recordSlotProgress(
  slotIndex: number,
  progress: { readonly unitLevel: number; readonly sectorClearedCount: number },
  storage?: RosterStorageLike | null,
): CharacterRosterState {
  assertValidSlotIndex(slotIndex);
  const roster = loadRoster(storage);
  const existing = roster.slots[slotIndex];
  const { unitLevel, sectorClearedCount } = progress;
  if (!existing || (existing.unitLevel === unitLevel && existing.sectorClearedCount === sectorClearedCount)) {
    return roster;
  }
  const slots = roster.slots.map((s, i) =>
    i === slotIndex && s ? { ...s, unitLevel, sectorClearedCount } : s,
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

/** Serializes the normalized roster to JSON for backup export. */
export function exportRosterJson(roster: CharacterRosterState): string {
  return JSON.stringify(normalizeRosterShape(roster), null, 2);
}

/** Parses and validates a JSON roster backup string. Throws on invalid JSON or incompatible schema. */
export function importRosterJson(json: string): CharacterRosterState {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Invalid roster JSON backup');
  }
  const parsed = RosterEnvelopeSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Incompatible roster backup schema');
  }
  const slots = parsed.data.slots.map((slot) => (slot ? cloneSlot(slot) : null));
  const activeSlotIndex = normalizeActiveSlotIndex(slots, parsed.data.activeSlotIndex);
  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex,
    slots,
  };
}

function normalizeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function normalizeAccountLedger(ledger: SharedAccountLedger): SharedAccountLedger {
  const seen = new Set<string>();
  const unlockedCodexIds: string[] = [];
  for (const rawId of ledger.unlockedCodexIds) {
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
  return {
    sharedScrip: 0,
    sharedTape: 0,
    sharedRedactions: 0,
    unlockedCodexIds: [],
  };
}

/** Loads the account-wide shared ledger from localStorage (Node/SSR safe and resilient to corrupt payloads). */
export function loadAccountLedger(storage?: RosterStorageLike | null): SharedAccountLedger {
  const target = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!target) {
    return createEmptyAccountLedger();
  }

  let raw: string | null = null;
  try {
    raw = target.getItem(ACCOUNT_LEDGER_STORAGE_KEY);
  } catch {
    return createEmptyAccountLedger();
  }

  if (raw === null || raw.trim() === '') {
    return createEmptyAccountLedger();
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return createEmptyAccountLedger();
  }

  const parsed = SharedAccountLedgerSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return createEmptyAccountLedger();
  }

  return normalizeAccountLedger(parsed.data);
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

/** Resets the persisted shared account ledger to zero balances and empty codex unlocks. */
export function resetAccountLedger(storage?: RosterStorageLike | null): SharedAccountLedger {
  return saveAccountLedger(createEmptyAccountLedger(), storage);
}

/** Serializes the full 6-slot roster and shared account ledger into a versioned JSON backup string. */
export function exportRosterBackupJson(storage?: RosterStorageLike | null): string {
  const payload: RosterBackupPayload = {
    version: ROSTER_BACKUP_VERSION,
    roster: normalizeRosterShape(loadRoster(storage)),
    ledger: loadAccountLedger(storage),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Strictly validates and restores a versioned JSON backup containing both the 6-slot roster
 * and the shared account ledger. Rejects malformed or incompatible payloads without mutating
 * existing persisted state.
 */
export function importRosterBackupJson(
  rawJson: string,
  storage?: RosterStorageLike | null,
): RosterBackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid roster backup JSON');
  }

  const parsed = RosterBackupSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Incompatible roster backup schema');
  }

  const slots = parsed.data.roster.slots.map((slot) => (slot ? cloneSlot(slot) : null));
  const activeSlotIndex = normalizeActiveSlotIndex(slots, parsed.data.roster.activeSlotIndex);
  const nextRoster: CharacterRosterState = {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex,
    slots,
  };
  const nextLedger = normalizeAccountLedger(parsed.data.ledger);

  const persistedRoster = persistRoster(nextRoster, storage);
  const persistedLedger = saveAccountLedger(nextLedger, storage);

  return {
    version: ROSTER_BACKUP_VERSION,
    roster: persistedRoster,
    ledger: persistedLedger,
  };
}
