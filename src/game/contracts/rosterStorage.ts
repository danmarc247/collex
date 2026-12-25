import { z } from 'zod';
import { createRng, deriveSeed } from '../../sim/core';
import { starterInventory } from '../../sim/items';
import { type ExtendedSaveData, parseSave, SAVE_VERSION } from '../../sim/save';
import { CurrencyCount, MAX_CURRENCY } from '../../sim/save/schemas/inventory';
import { CHASSIS_PROFILE_IDS, type ChassisProfileId, ChassisProfileIdSchema } from '../../sim/systems';
import { getDefaultLocalStorage } from './browserStorage';

/** Fixed number of operative slots supported in local roster storage. */
export const MAX_CHARACTER_SLOTS = 6;
/** Versioned localStorage key for the 6-slot character roster. */
export const ROSTER_STORAGE_KEY = 'collex.roster.v1';
/** Versioned localStorage key for the account-wide shared ledger. */
export const ACCOUNT_LEDGER_STORAGE_KEY = 'collex.account.ledger.v1';
/** Envelope schema version for early-dev adaptive schema validation. */
export const ROSTER_SCHEMA_VERSION = 1;
export const DEFAULT_CHARACTER_CALLSIGN = 'K-04';
export const DEFAULT_CHASSIS_PROFILE: ChassisProfileId = 'vanguard_breacher';
export const MAX_CALLSIGN_LENGTH = 24;
export const MAX_UNLOCKED_CODEX_IDS = 512;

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

/** The localStorage part of a backup; the saves themselves are added in `saveBackup.ts`. */
export interface RosterBackupPart {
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
  sharedScrip: CurrencyCount,
  sharedTape: CurrencyCount,
  sharedRedactions: CurrencyCount,
  unlockedCodexIds: z.array(z.string().trim().min(1).max(128)).max(MAX_UNLOCKED_CODEX_IDS),
});

const RosterBackupSchema = z.object({
  roster: RosterEnvelopeSchema,
  ledger: SharedAccountLedgerSchema,
});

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
  return profile && CHASSIS_PROFILE_IDS.includes(profile) ? profile : DEFAULT_CHASSIS_PROFILE;
}

function normalizeActiveSlotIndex(
  slots: readonly (CharacterSlot | null)[],
  candidate: number | null,
): number | null {
  if (isValidSlotIndex(candidate) && slots[candidate] !== null) return candidate;
  const firstOccupied = slots.findIndex((s) => s !== null);
  return firstOccupied >= 0 ? firstOccupied : null;
}

function cloneSlot(slot: CharacterSlot): CharacterSlot {
  return { ...slot, saveData: slot.saveData ? structuredClone(slot.saveData) : null };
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
  return {
    schemaVersion: ROSTER_SCHEMA_VERSION,
    activeSlotIndex: null,
    slots: Array.from({ length: MAX_CHARACTER_SLOTS }, () => null),
    ...(schemaWarning ? { schemaWarning } : {}),
  };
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
