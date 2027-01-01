/**
 * Authoritative VFX Debug Registry & Preview Controller.
 *
 * Pure TypeScript catalog (zero `three`, zero DOM) of every inspectable visual effect across
 * 7 subsystems: dynamic orbital glitch transitions (imported directly from
 * `ORBITAL_GLITCH_VARIANTS`), player ailment glows, combat bursts/feedback, boss telegraphs,
 * locomotion FX, hub micro-FX, and environment FX.
 */

import {
  CORE_VFX_ENTRIES,
  ORBITAL_GLITCH_ENTRIES,
  VFX_CATEGORIES,
  type VfxCategory,
  type VfxEntry,
} from './vfxCatalog';

export {
  VFX_CATEGORIES,
  VFX_CATEGORY_LABELS,
  type VfxCategory,
  type VfxEntry,
  type VfxMode,
} from './vfxCatalog';

export const VFX_REGISTRY: readonly VfxEntry[] = Object.freeze([
  ...ORBITAL_GLITCH_ENTRIES,
  ...CORE_VFX_ENTRIES,
]);

const ENTRY_BY_ID = new Map<string, VfxEntry>();
const ENTRIES_BY_CATEGORY = new Map<VfxCategory, VfxEntry[]>();
const SEARCH_WORDS_BY_ID = new Map<string, readonly string[]>();

function buildSearchWords(entry: VfxEntry): readonly string[] {
  const raw =
    `${entry.id} ${entry.label} ${entry.category} ${entry.description} ${entry.tags.join(' ')}`.toLowerCase();
  const words = new Set<string>();
  for (const chunk of raw.split(/\s+/)) {
    if (!chunk) continue;
    words.add(chunk);
    for (const part of chunk.split(/[^a-z0-9#_]+/)) {
      if (part) words.add(part);
    }
    for (const sub of chunk.split(/[^a-z0-9#]+/)) {
      if (sub) words.add(sub);
    }
  }
  return Array.from(words);
}

for (const cat of VFX_CATEGORIES) {
  ENTRIES_BY_CATEGORY.set(cat, []);
}

for (const entry of VFX_REGISTRY) {
  if (ENTRY_BY_ID.has(entry.id)) {
    throw new Error(`Duplicate VFX registry id: ${entry.id}`);
  }
  ENTRY_BY_ID.set(entry.id, entry);
  ENTRIES_BY_CATEGORY.get(entry.category)?.push(entry);
  SEARCH_WORDS_BY_ID.set(entry.id, buildSearchWords(entry));
}

for (const [cat, entries] of ENTRIES_BY_CATEGORY) {
  ENTRIES_BY_CATEGORY.set(cat, Object.freeze(entries) as VfxEntry[]);
}

export function getVfxEntry(id: string): VfxEntry | undefined {
  return ENTRY_BY_ID.get(id);
}

export function listVfxByCategory(category: VfxCategory): readonly VfxEntry[] {
  return ENTRIES_BY_CATEGORY.get(category) ?? [];
}

export function searchVfxEntries(query: string, category?: VfxCategory): readonly VfxEntry[] {
  const pool = category ? listVfxByCategory(category) : VFX_REGISTRY;
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return pool;

  const tokens = trimmed.split(/\s+/);
  return pool.filter((entry) => {
    const words = SEARCH_WORDS_BY_ID.get(entry.id) ?? [];
    for (const token of tokens) {
      if (!words.some((w) => w.startsWith(token))) return false;
    }
    return true;
  });
}

export interface VfxTriggerEvent {
  readonly id: string;
  readonly entry: VfxEntry;
  readonly sequence: number;
}

export interface VfxToggleEvent {
  readonly id: string;
  readonly entry: VfxEntry;
  readonly active: boolean;
}

export type VfxTriggerListener = (event: VfxTriggerEvent) => void;
export type VfxToggleListener = (event: VfxToggleEvent) => void;

export interface VfxPreviewController {
  isActive(id: string): boolean;
  getActiveIds(): readonly string[];
  getTriggerCount(id?: string): number;
  trigger(id: string): VfxTriggerEvent;
  toggle(id: string): boolean;
  setToggle(id: string, active: boolean): boolean;
  clearToggles(): void;
  onTrigger(listener: VfxTriggerListener): () => void;
  onToggle(listener: VfxToggleListener): () => void;
  dispose(): void;
}

function requireEntry(id: string): VfxEntry {
  const entry = ENTRY_BY_ID.get(id);
  if (!entry) {
    throw new Error(`Unknown VFX registry id: ${id}`);
  }
  return entry;
}

export function createVfxPreviewController(): VfxPreviewController {
  const activeToggles = new Set<string>();
  const triggerCounts = new Map<string, number>();
  const triggerListeners = new Set<VfxTriggerListener>();
  const toggleListeners = new Set<VfxToggleListener>();
  let totalTriggers = 0;

  function emitToggle(entry: VfxEntry, active: boolean): void {
    const event: VfxToggleEvent = { id: entry.id, entry, active };
    for (const listener of [...toggleListeners]) {
      listener(event);
    }
  }

  return {
    isActive(id: string): boolean {
      return activeToggles.has(id);
    },

    getActiveIds(): readonly string[] {
      return Array.from(activeToggles);
    },

    getTriggerCount(id?: string): number {
      if (id === undefined) return totalTriggers;
      return triggerCounts.get(id) ?? 0;
    },

    trigger(id: string): VfxTriggerEvent {
      const entry = requireEntry(id);
      if (entry.mode !== 'trigger') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be triggered.`);
      }
      totalTriggers += 1;
      triggerCounts.set(id, (triggerCounts.get(id) ?? 0) + 1);
      const event: VfxTriggerEvent = {
        id: entry.id,
        entry,
        sequence: totalTriggers,
      };
      for (const listener of [...triggerListeners]) {
        listener(event);
      }
      return event;
    },

    setToggle(id: string, active: boolean): boolean {
      const entry = requireEntry(id);
      if (entry.mode !== 'toggle') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be toggled.`);
      }
      const currentlyActive = activeToggles.has(id);
      if (currentlyActive === active) return active;

      if (active) activeToggles.add(id);
      else activeToggles.delete(id);

      emitToggle(entry, active);
      return active;
    },

    toggle(id: string): boolean {
      const entry = requireEntry(id);
      if (entry.mode !== 'toggle') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be toggled.`);
      }
      const next = !activeToggles.has(id);
      if (next) activeToggles.add(id);
      else activeToggles.delete(id);

      emitToggle(entry, next);
      return next;
    },

    clearToggles(): void {
      if (activeToggles.size === 0) return;
      const ids = Array.from(activeToggles);
      activeToggles.clear();
      for (const id of ids) {
        const entry = ENTRY_BY_ID.get(id);
        if (entry) emitToggle(entry, false);
      }
    },

    onTrigger(listener: VfxTriggerListener): () => void {
      triggerListeners.add(listener);
      return () => {
        triggerListeners.delete(listener);
      };
    },

    onToggle(listener: VfxToggleListener): () => void {
      toggleListeners.add(listener);
      return () => {
        toggleListeners.delete(listener);
      };
    },

    dispose(): void {
      this.clearToggles();
      triggerListeners.clear();
      toggleListeners.clear();
      triggerCounts.clear();
      totalTriggers = 0;
    },
  };
}
