/** Small helpers for the parts of a save that are kept per Sector id. */

export type SectorRecords = Record<string, Record<string, unknown>>;

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A deep copy of every entry; an empty record when there is none. */
export function cloneRecords(given: SectorRecords | undefined): SectorRecords {
  const out: SectorRecords = {};
  if (given) {
    for (const [id, entry] of Object.entries(given)) out[id] = structuredClone(entry);
  }
  return out;
}
