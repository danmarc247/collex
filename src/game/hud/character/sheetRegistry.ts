/**
 * Pluggable extension registry for the unified Character, Gear, Augmentations & Inventory sheet.
 * Future tabs (Cosmetics, Codex, Loadout Presets) and side drawers register here without modifying
 * core sheet code. Pure TypeScript; DOM mounting is delegated to each extension's `mount(ctx)`.
 */
import type { HudIntents, HudState } from '../state';
import type { Ui } from '../ui';

export type SheetExtensionKind = 'tab' | 'drawer';

export interface SheetExtensionContext {
  readonly root: HTMLElement;
  readonly intents: HudIntents;
  readonly ui: Ui;
}

export interface SheetExtensionHandle {
  update?(state: HudState): void;
  dispose?(): void;
}

export interface SheetExtensionDescriptor {
  readonly id: string;
  readonly label: string;
  readonly kind: SheetExtensionKind;
  /** Optional sort order; lower values appear earlier. Ties break deterministically by `id`. */
  readonly order?: number;
  mount(ctx: SheetExtensionContext): SheetExtensionHandle | HTMLElement | undefined;
  update?(state: HudState): void;
  dispose?(): void;
}

export type SheetTabRegistration = Omit<SheetExtensionDescriptor, 'kind'>;
export type SheetDrawerRegistration = Omit<SheetExtensionDescriptor, 'kind'>;

const tabRegistry = new Map<string, SheetExtensionDescriptor>();
const drawerRegistry = new Map<string, SheetExtensionDescriptor>();
const changeListeners = new Set<() => void>();

function notifyChange(): void {
  for (const listener of changeListeners) {
    listener();
  }
}

function compareDescriptors(a: SheetExtensionDescriptor, b: SheetExtensionDescriptor): number {
  const orderDiff = (a.order ?? 100) - (b.order ?? 100);
  if (orderDiff !== 0) return orderDiff;
  return a.id.localeCompare(b.id);
}

/**
 * Registers a top-level sheet tab extension (e.g. Cosmetics, Codex, Loadout Presets).
 * Returns a disposer function that unregisters the tab.
 */
export function registerSheetTab(descriptor: SheetTabRegistration): () => void {
  const entry: SheetExtensionDescriptor = { ...descriptor, kind: 'tab' };
  tabRegistry.set(entry.id, entry);
  notifyChange();
  return () => {
    if (tabRegistry.get(entry.id) === entry) {
      tabRegistry.delete(entry.id);
      notifyChange();
    }
  };
}

/**
 * Registers a collapsible/side drawer extension on the unified sheet.
 * Returns a disposer function that unregisters the drawer.
 */
export function registerSheetDrawer(descriptor: SheetDrawerRegistration): () => void {
  const entry: SheetExtensionDescriptor = { ...descriptor, kind: 'drawer' };
  drawerRegistry.set(entry.id, entry);
  notifyChange();
  return () => {
    if (drawerRegistry.get(entry.id) === entry) {
      drawerRegistry.delete(entry.id);
      notifyChange();
    }
  };
}

/** Lists registered external sheet tabs in deterministic order. */
export function listSheetTabs(): readonly SheetExtensionDescriptor[] {
  return [...tabRegistry.values()].sort(compareDescriptors);
}

/** Lists registered external sheet drawers in deterministic order. */
export function listSheetDrawers(): readonly SheetExtensionDescriptor[] {
  return [...drawerRegistry.values()].sort(compareDescriptors);
}

/** Subscribes to registry additions/removals/resets. Returns an unsubscribe callback. */
export function onSheetRegistryChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/** Clears all registered tabs and drawers (for tests and hot-reload cleanup). */
export function resetSheetRegistry(): void {
  tabRegistry.clear();
  drawerRegistry.clear();
  notifyChange();
}
