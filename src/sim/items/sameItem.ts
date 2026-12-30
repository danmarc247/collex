import type { Item, ItemWork } from './types';

function sameWork(a: ItemWork | undefined, b: ItemWork | undefined): boolean {
  if (a === b) return true;
  if (a?.imprints !== b?.imprints || a?.shielded !== b?.shielded || a?.rolls !== b?.rolls) return false;
  if (a?.rerolls?.length !== b?.rerolls?.length) return false;
  return (a?.rerolls ?? []).every((p, i) => {
    const q = b?.rerolls?.[i];
    return p.affix === q?.affix && p.rejected === q.rejected && p.roll === q.roll && p.open === q.open;
  });
}

/** Affixes are replaced in place and leave the value of the item as it was, so each one counts. */
export function sameItem(a: Item | null | undefined, b: Item | null | undefined): boolean {
  if (!a || !b) return a === b;
  if (a.id !== b.id || a.name !== b.name || a.tier !== b.tier || a.level !== b.level) return false;
  if (a.calibration !== b.calibration || a.value !== b.value) return false;
  if (a.locked !== b.locked || a.junk !== b.junk || a.reserveAction !== b.reserveAction) return false;
  if (a.overclock !== b.overclock || !sameWork(a.workshop, b.workshop)) return false;
  if (a.affixes.length !== b.affixes.length) return false;
  for (let i = 0; i < a.affixes.length; i++) {
    const x = a.affixes[i];
    const y = b.affixes[i];
    if (x?.id !== y?.id || x?.value !== y?.value || x?.paradox !== y?.paradox) return false;
  }
  if (a.resale?.scrip !== b.resale?.scrip || a.resale?.tape !== b.resale?.tape) return false;
  return sameItem(a.sockets?.lens, b.sockets?.lens) && sameItem(a.sockets?.cue, b.sockets?.cue);
}

export const sameItems = (a?: readonly Item[], b?: readonly Item[]): boolean =>
  !a || !b ? a === b : a.length === b.length && a.every((it, i) => sameItem(it, b[i]));
