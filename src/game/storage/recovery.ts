/** What happened when the save of a slot could not be read. One per page load: only one slot is loaded. */
export type SlotRecovery =
  | { readonly kind: 'restored'; readonly slot: number; readonly level: number; readonly savedAt: number }
  | { readonly kind: 'unreadable'; readonly slot: number; readonly raw: unknown };

let current: SlotRecovery | null = null;

export const slotRecovery = (): SlotRecovery | null => current;

export function setSlotRecovery(next: SlotRecovery | null): void {
  current = next;
}

/** Forgets what is known about a slot, because its character or its save was replaced. */
export function clearSlotRecovery(slot: number): void {
  if (current?.slot === slot) current = null;
}

/** Nothing may be written to a slot with unreadable data until the player has chosen. */
export const isSlotLocked = (slot: number): boolean =>
  current?.kind === 'unreadable' && current.slot === slot;

/** The unreadable data as a file for the player. */
export const exportUnreadable = (r: Extract<SlotRecovery, { kind: 'unreadable' }>): string =>
  JSON.stringify({ slot: r.slot + 1, unreadableSave: r.raw }, null, 2);

/** "4 min", "3 h", "2 days": how old a restored copy is. */
export function ageText(savedAt: number, now: number): string {
  const minutes = Math.max(1, Math.round((now - savedAt) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}
