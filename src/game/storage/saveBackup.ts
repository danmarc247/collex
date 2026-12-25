import { parseSave } from '../../sim/save';
import {
  parseRosterBackupPart,
  type RosterStorageLike,
  readRosterBackupPart,
  writeRosterBackupPart,
} from '../contracts/rosterStorage';
import { readStoredCharacter, type StoredCharacter, writeStoredCharacters } from './index';

/** Version 1 held only the roster and the ledger, without any save. */
export const SAVE_BACKUP_VERSION = 2;

/** `message` is shown to the player as it is. */
export class BackupError extends Error {}

/** Everything a player owns, as JSON: roster, shared ledger, and the save and story of every character. */
export async function exportSaveBackup(rosterStorage?: RosterStorageLike | null): Promise<string> {
  const part = readRosterBackupPart(rosterStorage);
  let characters: (StoredCharacter | null)[];
  try {
    characters = await Promise.all(
      part.roster.slots.map((slot, i) => (slot ? readStoredCharacter(i, rosterStorage) : null)),
    );
  } catch {
    throw new BackupError('SAVES CANNOT BE READ // NO BACKUP MADE');
  }
  return JSON.stringify({ version: SAVE_BACKUP_VERSION, ...part, characters }, null, 2);
}

function parseCharacter(raw: unknown, slot: number): StoredCharacter {
  if (raw !== null && raw !== undefined && (typeof raw !== 'object' || Array.isArray(raw))) {
    throw new BackupError(`SAVE OF SLOT ${slot + 1} IS DAMAGED // NOTHING CHANGED`);
  }
  const c = (raw ?? {}) as Partial<StoredCharacter>;
  const rawSave = c.save ?? null;
  const story = c.story ?? null;
  const parsedSave = rawSave === null ? null : parseSave(rawSave);
  if ((rawSave !== null && !parsedSave) || (story !== null && typeof story !== 'string')) {
    throw new BackupError(`SAVE OF SLOT ${slot + 1} IS DAMAGED // NOTHING CHANGED`);
  }
  return { save: parsedSave, story };
}

/**
 * Replaces every character with those of a backup. Checks the whole file first: when anything is wrong
 * it throws a `BackupError` and leaves the stored characters as they are.
 */
export async function importSaveBackup(
  json: string,
  rosterStorage?: RosterStorageLike | null,
): Promise<void> {
  let raw: { version?: unknown; characters?: unknown } | null;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('INVALID BACKUP JSON');
  }
  if (raw?.version === 1) {
    throw new BackupError('OLD BACKUP WITHOUT SAVES // NOTHING CHANGED');
  }
  const part = parseRosterBackupPart(raw);
  if (raw?.version !== SAVE_BACKUP_VERSION || !part || !Array.isArray(raw.characters)) {
    throw new BackupError('INVALID BACKUP JSON');
  }
  const stored: unknown[] = raw.characters;
  const characters = part.roster.slots.map((slot, i) => (slot ? parseCharacter(stored[i], i) : null));

  // A new time stamp makes these other characters than the one the running game may hold, so that
  // game neither continues with them nor saves over them (see characterSession.ts).
  const lastPlayedAt = new Date().toISOString();
  const slots = part.roster.slots.map((slot, i) =>
    slot ? { ...slot, lastPlayedAt, fresh: characters[i]?.save === null } : null,
  );
  let undo: () => Promise<void>;
  try {
    undo = await writeStoredCharacters(characters);
  } catch {
    throw new BackupError('STORAGE IS BLOCKED OR FULL // NOTHING CHANGED');
  }
  if (!writeRosterBackupPart({ ...part, roster: { ...part.roster, slots } }, rosterStorage)) {
    // The old roster still stands, so the old saves must stand with it.
    const undone = await undo().then(
      () => true,
      () => false,
    );
    throw new BackupError(
      `STORAGE IS BLOCKED OR FULL // ${undone ? 'NOTHING CHANGED' : 'RESTORE INCOMPLETE'}`,
    );
  }
}
