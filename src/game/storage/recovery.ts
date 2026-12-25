import {
  createCharacterInSlot,
  deleteCharacterSlot,
  loadRoster,
  type RosterStorageLike,
  saveRoster,
} from '../contracts/rosterStorage';

export type Recovery =
  | { kind: 'restored'; level: number; savedAt: number }
  | { kind: 'unreadable'; slot: number; raw: unknown; restart(): Promise<boolean> };

/** Only replace the same character the warning was raised for. Leave the raw save
 * available until the new character actually saves, just like ordinary slot creation. */
export function unreadableSlot(
  slot: number,
  owner: string,
  raw: unknown,
  removeCopies: () => Promise<void>,
  storage?: RosterStorageLike | null,
): Recovery {
  return {
    kind: 'unreadable',
    slot,
    raw,
    async restart() {
      const roster = loadRoster(storage);
      const old = roster.slots[slot];
      if (!old || roster.activeSlotIndex !== slot || `${old.id}|${old.lastPlayedAt}` !== owner) return false;
      const fresh = createCharacterInSlot(deleteCharacterSlot(roster, slot), slot, {
        callsign: old.callsign,
        chassisProfile: old.chassisProfile,
      });
      saveRoster(fresh, storage);
      const saved = loadRoster(storage).slots[slot];
      if (!saved?.fresh || saved.lastPlayedAt !== fresh.slots[slot]?.lastPlayedAt) return false;
      await removeCopies();
      return true;
    },
  };
}
