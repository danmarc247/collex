import { type InventoryState, ITEM_SLOTS, type Item, type ItemWork, type Stats } from './types';

function sameWork(a: ItemWork | undefined, b: ItemWork | undefined): boolean {
  if (a === b) return true;
  if (a?.imprints !== b?.imprints || a?.shielded !== b?.shielded || a?.rolls !== b?.rolls) return false;
  const x = a?.rerolls;
  const y = b?.rerolls;
  if (x === y) return true;
  if (!x || !y || x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) {
    const p = x[i],
      q = y[i];
    if (
      !p ||
      !q ||
      p.affix !== q.affix ||
      p.rejected !== q.rejected ||
      p.roll !== q.roll ||
      p.open !== q.open
    )
      return false;
  }
  return true;
}

function sameStats(a: Stats, b: Stats): boolean {
  if (a === b) return true;
  for (const k in a) if (a[k as keyof Stats] !== b[k as keyof Stats]) return false;
  for (const k in b) if (a[k as keyof Stats] !== b[k as keyof Stats]) return false;
  return true;
}

function sameList(a?: readonly string[], b?: readonly string[]): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Affixes are replaced in place and leave the value of the item as it was, so each one counts. */
export function sameItem(a: Item | null | undefined, b: Item | null | undefined): boolean {
  if (!a || !b) return a === b;
  if (a.id !== b.id || a.name !== b.name || a.tier !== b.tier || a.level !== b.level) return false;
  if (a.kind !== b.kind || a.base !== b.base || a.weaponClass !== b.weaponClass || a.flavor !== b.flavor)
    return false;
  if (
    !sameStats(a.stats, b.stats) ||
    !sameList(a.effects, b.effects) ||
    !sameList(a.grantedSkills, b.grantedSkills)
  )
    return false;
  if (
    a.skillChange?.skill !== b.skillChange?.skill ||
    a.skillChange?.change !== b.skillChange?.change ||
    a.drawback !== b.drawback
  )
    return false;
  if (!!a.sockets !== !!b.sockets) return false;
  if (a.calibration !== b.calibration || a.value !== b.value) return false;
  if (a.locked !== b.locked || a.junk !== b.junk || a.reserveAction !== b.reserveAction) return false;
  if (a.overclock !== b.overclock || !sameWork(a.workshop, b.workshop)) return false;
  if (a.affixes.length !== b.affixes.length) return false;
  for (let i = 0; i < a.affixes.length; i++) {
    const x = a.affixes[i];
    const y = b.affixes[i];
    if (x?.id !== y?.id || x?.stat !== y?.stat || x?.value !== y?.value || x?.paradox !== y?.paradox)
      return false;
  }
  if (a.resale?.scrip !== b.resale?.scrip || a.resale?.tape !== b.resale?.tape) return false;
  return sameItem(a.sockets?.lens, b.sockets?.lens) && sameItem(a.sockets?.cue, b.sockets?.cue);
}

export function sameItems(a?: readonly Item[], b?: readonly Item[]): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!sameItem(a[i], b[i])) return false;
  return true;
}

/** A changing stim timer may share the previous frozen contents only while all of these agree. */
export function sameInventoryContents(a: InventoryState, b: InventoryState): boolean {
  if (a.stims !== b.stims || a.nextId !== b.nextId || a.sovereignCatalysts !== b.sovereignCatalysts)
    return false;
  if (
    a.currencies.scrip !== b.currencies.scrip ||
    a.currencies.tape !== b.currencies.tape ||
    a.currencies.redactions !== b.currencies.redactions
  )
    return false;
  const x = a.workshop?.stored,
    y = b.workshop?.stored;
  if (
    a.workshop?.orders !== b.workshop?.orders ||
    x?.id !== y?.id ||
    x?.value !== y?.value ||
    x?.kind !== y?.kind ||
    x?.level !== y?.level
  )
    return false;
  if (!sameItems(a.items, b.items) || !sameItems(a.recovery, b.recovery)) return false;
  for (const k of ITEM_SLOTS) if (!sameItem(a.equipped[k], b.equipped[k])) return false;
  return true;
}
