import { OPTIONAL_ACTIONS } from '../../engine/bindings';
import {
  ACTION_NAMES,
  type ActionName,
  type Bindings,
  DEFAULT_BINDINGS,
  mergeBindings,
} from '../../engine/input';
import type { Dialog } from './dialog';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';

export interface OptionsTabContext {
  readonly ui: Ui;
  readonly intents: HudIntents;
  getState(): HudState | null;
}

export interface OptionsTabHandle {
  update?(state: HudState): void;
  dispose?(): void;
}

export interface OptionsTabDefinition {
  readonly id: string;
  readonly label: string;
  readonly order?: number;
  mount(container: HTMLElement, ctx: OptionsTabContext): OptionsTabHandle | (() => void) | undefined;
}

export interface OptionsDialogController {
  readonly dialog: Dialog;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  update(s: HudState): void;
  selectTab(id: string): boolean;
  getActiveTab(): string;
  isCapturingKeybind(): boolean;
  registerTab(tab: OptionsTabDefinition): () => void;
  listTabs(): readonly { readonly id: string; readonly label: string }[];
  dispose(): void;
}

export type CustomTabListener = (action: 'add' | 'remove', tab: OptionsTabDefinition) => void;
const globalCustomTabs = new Map<string, OptionsTabDefinition>();
export const globalTabListeners = new Set<CustomTabListener>();

/** Registers a custom Options tab globally across active and future Options dialogs. */
export function registerOptionsTab(tab: OptionsTabDefinition): () => void {
  const id = typeof tab.id === 'string' ? tab.id.trim() : '';
  if (!id) throw new Error('Options tab id must be a non-empty string');
  if (globalCustomTabs.has(id)) throw new Error(`Options tab "${id}" is already registered`);
  const normalized: OptionsTabDefinition = { ...tab, id };
  globalCustomTabs.set(id, normalized);
  for (const listener of [...globalTabListeners]) listener('add', normalized);
  return () => {
    if (globalCustomTabs.get(id) !== normalized) return;
    globalCustomTabs.delete(id);
    for (const listener of [...globalTabListeners]) listener('remove', normalized);
  };
}

/** Lists all currently registered global custom Options tabs. */
export function listOptionsTabs(): readonly OptionsTabDefinition[] {
  return Array.from(globalCustomTabs.values()).sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id),
  );
}

/** Formats a KeyboardEvent.code or MouseN code into a compact readable badge label. */
export function formatBindingCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}

/**
 * Computes updated keybind overrides when assigning `newCode` as the primary key of `targetAction`.
 * Deterministically resolves conflicts by swapping the target's previous primary key into any
 * conflicting action (or stripping the duplicate if the target already had the same key).
 */
export function computeReboundKeybinds(
  currentOverrides: Partial<Record<ActionName, string[]>> | undefined,
  targetAction: ActionName,
  newCode: string,
): Partial<Record<ActionName, string[]>> {
  const merged: Bindings = mergeBindings(currentOverrides);
  const prevTargetCodes = [...merged[targetAction]];
  const prevPrimary = prevTargetCodes[0];

  // Resolve duplicates across other actions deterministically.
  for (const action of ACTION_NAMES) {
    if (action === targetAction) continue;
    const codes = merged[action];
    const dupIdx = codes.indexOf(newCode);
    if (dupIdx >= 0) {
      const nextCodes = codes.filter((c) => c !== newCode);
      if (prevPrimary && prevPrimary !== newCode && !nextCodes.includes(prevPrimary)) {
        nextCodes.splice(dupIdx, 0, prevPrimary);
      }
      const mayBeEmpty = (OPTIONAL_ACTIONS as readonly string[]).includes(action);
      merged[action] = nextCodes.length > 0 || mayBeEmpty ? nextCodes : [...DEFAULT_BINDINGS[action]];
    }
  }

  // Assign newCode as primary binding for targetAction, keeping secondary bindings intact.
  const rest = prevTargetCodes.slice(1).filter((c) => c !== newCode);
  merged[targetAction] = [newCode, ...rest];

  // Store only overrides that differ from DEFAULT_BINDINGS (clean persisted payload).
  const overrides: Partial<Record<ActionName, string[]>> = {};
  for (const action of ACTION_NAMES) {
    const def = DEFAULT_BINDINGS[action];
    const cur = merged[action];
    if (cur.length !== def.length || cur.some((c, idx) => c !== def[idx])) {
      overrides[action] = cur;
    }
  }
  return overrides;
}
