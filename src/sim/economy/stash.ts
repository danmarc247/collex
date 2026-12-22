import { z } from 'zod';
import { addItem, INVENTORY_CAPACITY, type InventoryState, type Item, MAX_STIMS, removeItem } from '../items';
import { ItemSchema } from '../items/itemSchema';
import { stimPrice } from './index';

/** Number of tabs in the Outpost-04 persistent stash locker. */
export const STASH_TABS = 3;
/** Number of item slots per stash tab. */
export const STASH_SLOTS_PER_TAB = 40;

/** Ailments recognized by the Outpost-04 quick-prep cleanse service. */
export const AILMENT_KINDS = ['burn', 'poison', 'shock'] as const;
export type AilmentKind = (typeof AILMENT_KINDS)[number];

/** Base scrip cost to cleanse one active ailment at level 1. */
export const AILMENT_CLEANSE_COST_BASE = 15;
/** Additional scrip cost per level above 1 to cleanse one active ailment. */
export const AILMENT_CLEANSE_COST_PER_LEVEL = 2;

/** Item with optional lock flag preventing accidental stash deposit or bulk-scrap. */
export type StashItem = Item & { locked?: boolean };

export interface StashState {
  activeTab: number;
  tabs: (StashItem | null)[][];
}

export const StashItemSchema: z.ZodType<StashItem> = ItemSchema.and(
  z.object({ locked: z.boolean().optional() }),
);

export const StashTabSchema = z.array(StashItemSchema.nullable()).length(STASH_SLOTS_PER_TAB);

export function createEmptyTab(): (StashItem | null)[] {
  return Array.from({ length: STASH_SLOTS_PER_TAB }, () => null);
}

export function createEmptyTabs(): (StashItem | null)[][] {
  return Array.from({ length: STASH_TABS }, () => createEmptyTab());
}

export function createEmptyStash(): StashState {
  return { activeTab: 0, tabs: createEmptyTabs() };
}

function collectStashIds(tabs: readonly (readonly (StashItem | null)[])[]): number[] {
  const ids: number[] = [];
  for (const tab of tabs) {
    for (const slot of tab) {
      if (slot) ids.push(slot.id);
    }
  }
  return ids;
}

/**
 * Zod schema for the persistent 3-tab × 40-slot stash state.
 * Defaults missing/undefined fields to an empty 3-tab stash for legacy save compatibility.
 */
export const StashDataSchema: z.ZodType<StashState> = z
  .object({
    activeTab: z
      .number()
      .int()
      .min(0)
      .max(STASH_TABS - 1)
      .default(0),
    tabs: z.array(StashTabSchema).length(STASH_TABS).default(createEmptyTabs),
  })
  .refine(
    (s) => {
      const ids = collectStashIds(s.tabs);
      return new Set(ids).size === ids.length;
    },
    { message: 'stashed item ids must be unique across all tabs' },
  )
  .default(createEmptyStash);

/**
 * Parses stash state from raw save or stash payload, initializing an empty 3-tab stash
 * when legacy data omits stash structure or when given null/undefined.
 */
export function parseStashData(raw: unknown): StashState {
  if (raw === undefined || raw === null) return createEmptyStash();
  if (typeof raw === 'object' && 'stash' in raw) {
    const nested = (raw as { stash?: unknown }).stash;
    if (nested === undefined || nested === null) return createEmptyStash();
    const parsed = StashDataSchema.safeParse(nested);
    return parsed.success ? parsed.data : createEmptyStash();
  }
  const parsed = StashDataSchema.safeParse(raw);
  return parsed.success ? parsed.data : createEmptyStash();
}

export function isItemLocked(item: Pick<StashItem, 'locked'> | null | undefined): boolean {
  return item?.locked === true;
}

export function setItemLocked(item: StashItem, locked: boolean): StashItem {
  item.locked = locked;
  return item;
}

/** Switches active stash tab (0..STASH_TABS-1). Returns false if out of bounds. */
export function selectStashTab(stash: StashState, tabIndex: number): boolean {
  if (!Number.isInteger(tabIndex) || tabIndex < 0 || tabIndex >= STASH_TABS) return false;
  stash.activeTab = tabIndex;
  return true;
}

/** Returns the 40-slot view for the currently active tab (or an empty tab if invalid). */
export function getActiveStashTab(stash: StashState): readonly (StashItem | null)[] {
  return stash.tabs[stash.activeTab] ?? [];
}

/** Finds a stashed item by id, returning its coordinates or null. */
export function findInStash(
  stash: StashState,
  itemId: number,
): { tab: number; slot: number; item: StashItem } | null {
  for (let tab = 0; tab < STASH_TABS; tab++) {
    const slots = stash.tabs[tab];
    if (!slots) continue;
    for (let slot = 0; slot < STASH_SLOTS_PER_TAB; slot++) {
      const item = slots[slot];
      if (item && item.id === itemId) return { tab, slot, item };
    }
  }
  return null;
}

export interface DepositOptions {
  tab?: number;
  slot?: number;
}

export type StashTransferFailReason =
  'not_found' | 'locked' | 'invalid_tab' | 'invalid_slot' | 'slot_occupied' | 'stash_full' | 'inventory_full';

export type StashTransferResult =
  { ok: true; tab: number; slot: number; item: StashItem } | { ok: false; reason: StashTransferFailReason };

function isValidTab(tab: number): boolean {
  return Number.isInteger(tab) && tab >= 0 && tab < STASH_TABS;
}

function isValidSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < STASH_SLOTS_PER_TAB;
}

/**
 * Deterministically transfers an unlocked inventory item into the stash.
 * Blocks locked items (`locked: true`) and preserves inventory on any failure.
 */
export function depositToStash(
  inv: InventoryState,
  stash: StashState,
  itemId: number,
  opts: DepositOptions = {},
): StashTransferResult {
  const tab = opts.tab ?? stash.activeTab;
  if (!isValidTab(tab)) return { ok: false, reason: 'invalid_tab' };
  const targetTab = stash.tabs[tab];
  if (!targetTab) return { ok: false, reason: 'invalid_tab' };

  const item = inv.items.find((it) => it.id === itemId) as StashItem | undefined;
  if (!item) return { ok: false, reason: 'not_found' };
  if (isItemLocked(item)) return { ok: false, reason: 'locked' };

  let slot = opts.slot;
  if (slot !== undefined) {
    if (!isValidSlot(slot)) return { ok: false, reason: 'invalid_slot' };
    if (targetTab[slot] !== null) return { ok: false, reason: 'slot_occupied' };
  } else {
    slot = targetTab.indexOf(null);
    if (slot < 0) return { ok: false, reason: 'stash_full' };
  }

  const removed = removeItem(inv, itemId) as StashItem | null;
  if (!removed) return { ok: false, reason: 'not_found' };
  targetTab[slot] = removed;
  return { ok: true, tab, slot, item: removed };
}

export type WithdrawTarget =
  number | { itemId: number; tab?: never; slot?: never } | { tab: number; slot: number; itemId?: never };

/**
 * Deterministically withdraws an item from the stash into player inventory.
 * Preserves stash and inventory if inventory is full or the target is empty/invalid.
 */
export function withdrawFromStash(
  inv: InventoryState,
  stash: StashState,
  target: WithdrawTarget,
): StashTransferResult {
  let tab: number;
  let slot: number;
  let item: StashItem | null = null;

  if (typeof target === 'number' || ('itemId' in target && target.itemId !== undefined)) {
    const itemId = typeof target === 'number' ? target : target.itemId;
    const found = findInStash(stash, itemId);
    if (!found) return { ok: false, reason: 'not_found' };
    tab = found.tab;
    slot = found.slot;
    item = found.item;
  } else {
    tab = target.tab;
    slot = target.slot;
    if (!isValidTab(tab)) return { ok: false, reason: 'invalid_tab' };
    if (!isValidSlot(slot)) return { ok: false, reason: 'invalid_slot' };
    item = stash.tabs[tab]?.[slot] ?? null;
    if (!item) return { ok: false, reason: 'not_found' };
  }

  if (inv.items.length >= INVENTORY_CAPACITY) {
    return { ok: false, reason: 'inventory_full' };
  }

  const tabSlots = stash.tabs[tab];
  if (!tabSlots) return { ok: false, reason: 'invalid_tab' };
  tabSlots[slot] = null;
  addItem(inv, item);
  return { ok: true, tab, slot, item };
}

export interface BulkScrapOptions {
  /** Only explicit confirmation mutates inventory. Dry runs always preview. */
  confirm?: boolean;
  dryRun?: boolean;
}

export interface BulkScrapResult {
  confirmed: boolean;
  scripTally: number;
  scrappedIds: number[];
  scrappedItems: StashItem[];
  skippedLockedIds: number[];
}

/** Bind confirmation to both the displayed payout and the exact items it covers. */
export function scrapQuote(ids: readonly number[], scrip: number): string {
  return JSON.stringify([ids, scrip]);
}

/**
 * Bulk-scraps unlocked Tier 1 items marked as junk in player inventory into scrip.
 * Respects `locked: true` and supports dry-run/confirmation preview without mutation.
 */
export function bulkScrapUnlockedTier1(inv: InventoryState, opts: BulkScrapOptions = {}): BulkScrapResult {
  const execute = opts.confirm === true && !opts.dryRun;
  let scripTally = 0;
  const scrappedIds: number[] = [];
  const scrappedItems: StashItem[] = [];
  const skippedLockedIds: number[] = [];
  const kept: Item[] = [];

  for (const raw of inv.items) {
    const item = raw as StashItem;
    if (item.tier === 1) {
      if (isItemLocked(item)) {
        skippedLockedIds.push(item.id);
        kept.push(item);
      } else if (item.junk === true) {
        scrappedIds.push(item.id);
        scrappedItems.push(item);
        scripTally += Math.max(0, Math.round(item.value));
      } else kept.push(item);
    } else {
      kept.push(item);
    }
  }

  if (execute && scrappedIds.length > 0) {
    inv.items.length = 0;
    inv.items.push(...kept);
    inv.currencies.scrip += scripTally;
  }

  return { confirmed: execute, scripTally, scrappedIds, scrappedItems, skippedLockedIds };
}

export type AilmentsInput =
  readonly AilmentKind[] | Partial<Record<string, boolean | number | { active?: boolean }>>;

export function normalizeActiveAilments(ailments?: AilmentsInput): AilmentKind[] {
  if (!ailments) return [];
  if (Array.isArray(ailments)) {
    const set = new Set<AilmentKind>();
    for (const k of ailments) {
      if ((AILMENT_KINDS as readonly string[]).includes(k)) set.add(k);
    }
    return AILMENT_KINDS.filter((k) => set.has(k));
  }
  const map = ailments as Partial<Record<string, boolean | number | { active?: boolean }>>;
  const out: AilmentKind[] = [];
  for (const k of AILMENT_KINDS) {
    const entry = map[k];
    if (entry === true || (typeof entry === 'number' && entry > 0)) {
      out.push(k);
    } else if (typeof entry === 'object' && entry !== null && entry.active === true) {
      out.push(k);
    }
  }
  return out;
}

export function ailmentCleanseUnitCost(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return AILMENT_CLEANSE_COST_BASE + AILMENT_CLEANSE_COST_PER_LEVEL * (lv - 1);
}

export interface QuickPrepOptions {
  level?: number;
  stimPrice?: number;
  activeAilments?: AilmentsInput;
}

export interface QuickPrepSummary {
  stimsNeeded: number;
  stimUnitPrice: number;
  stimRefillCost: number;
  activeAilments: AilmentKind[];
  cleanseUnitPrice: number;
  ailmentCleanseCost: number;
  totalCost: number;
  canAfford: boolean;
  currentScrip: number;
  nothingToPrep: boolean;
}

/**
 * Computes deterministic 1-click Quick-Prep costs for refilling stims to MAX_STIMS
 * and cleansing active ailments at Outpost-04.
 */
export function quickPrepSummary(inv: InventoryState, opts: QuickPrepOptions = {}): QuickPrepSummary {
  const level = Math.max(1, Math.floor(opts.level ?? 1));
  const stimsNeeded = Math.max(0, MAX_STIMS - inv.stims);
  const stimUnitPrice = Math.max(0, Math.round(opts.stimPrice ?? stimPrice(level)));
  const stimRefillCost = stimsNeeded * stimUnitPrice;
  const activeAilments = normalizeActiveAilments(opts.activeAilments);
  const cleanseUnitPrice = ailmentCleanseUnitCost(level);
  const ailmentCleanseCost = activeAilments.length * cleanseUnitPrice;
  const totalCost = stimRefillCost + ailmentCleanseCost;

  return {
    stimsNeeded,
    stimUnitPrice,
    stimRefillCost,
    activeAilments,
    cleanseUnitPrice,
    ailmentCleanseCost,
    totalCost,
    canAfford: inv.currencies.scrip >= totalCost,
    currentScrip: inv.currencies.scrip,
    nothingToPrep: stimsNeeded === 0 && activeAilments.length === 0,
  };
}

export type QuickPrepExecuteResult =
  | {
      ok: true;
      applied: boolean;
      summary: QuickPrepSummary;
      stimsAdded: number;
      cleansedAilments: AilmentKind[];
      scripSpent: number;
    }
  | {
      ok: false;
      reason: 'insufficient_scrip';
      summary: QuickPrepSummary;
      stimsAdded: 0;
      cleansedAilments: [];
      scripSpent: 0;
    };

/**
 * Executes 1-click Quick-Prep (refill stims + cleanse active ailments) if affordable.
 * Does not mutate inventory if scrip is insufficient.
 */
export function executeQuickPrep(inv: InventoryState, opts: QuickPrepOptions = {}): QuickPrepExecuteResult {
  const summary = quickPrepSummary(inv, opts);
  if (summary.nothingToPrep) {
    return { ok: true, applied: false, summary, stimsAdded: 0, cleansedAilments: [], scripSpent: 0 };
  }
  if (!summary.canAfford) {
    return {
      ok: false,
      reason: 'insufficient_scrip',
      summary,
      stimsAdded: 0,
      cleansedAilments: [],
      scripSpent: 0,
    };
  }
  inv.currencies.scrip -= summary.totalCost;
  inv.stims = MAX_STIMS;
  return {
    ok: true,
    applied: true,
    summary,
    stimsAdded: summary.stimsNeeded,
    cleansedAilments: summary.activeAilments,
    scripSpent: summary.totalCost,
  };
}
