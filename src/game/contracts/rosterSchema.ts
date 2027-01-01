import { z } from 'zod';
import { type ExtendedSaveData, parseSave } from '../../sim/save';
import { CurrencyCount } from '../../sim/save/schemas/inventory';
import { CHASSIS_PROFILE_IDS, type ChassisProfileId, ChassisProfileIdSchema } from '../../sim/systems';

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

export const RosterEnvelopeSchema = z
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

export const RosterBackupSchema = z.object({
  roster: RosterEnvelopeSchema,
  ledger: SharedAccountLedgerSchema,
});

export function assertValidSlotIndex(slotIndex: number): void {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CHARACTER_SLOTS) {
    throw new RangeError(`slotIndex must be an integer between 0 and ${MAX_CHARACTER_SLOTS - 1}`);
  }
}

export function isValidSlotIndex(slotIndex: number | null | undefined): slotIndex is number {
  return (
    typeof slotIndex === 'number' &&
    Number.isInteger(slotIndex) &&
    slotIndex >= 0 &&
    slotIndex < MAX_CHARACTER_SLOTS
  );
}

export function normalizeCallsign(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().slice(0, MAX_CALLSIGN_LENGTH);
  return trimmed.length > 0 ? trimmed : DEFAULT_CHARACTER_CALLSIGN;
}

export function normalizeChassisProfile(profile: ChassisProfileId | undefined): ChassisProfileId {
  return profile && CHASSIS_PROFILE_IDS.includes(profile) ? profile : DEFAULT_CHASSIS_PROFILE;
}

export function normalizeActiveSlotIndex(
  slots: readonly (CharacterSlot | null)[],
  candidate: number | null,
): number | null {
  if (isValidSlotIndex(candidate) && slots[candidate] !== null) return candidate;
  const firstOccupied = slots.findIndex((s) => s !== null);
  return firstOccupied >= 0 ? firstOccupied : null;
}

export function cloneSlot(slot: CharacterSlot): CharacterSlot {
  return { ...slot, saveData: slot.saveData ? structuredClone(slot.saveData) : null };
}

export function normalizeRosterShape(roster: CharacterRosterState): CharacterRosterState {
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
