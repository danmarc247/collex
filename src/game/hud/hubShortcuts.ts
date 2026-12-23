/**
 * Pluggable, data-driven Hub Shortcut Registry.
 * Starts completely empty with zero hardcoded keybinds enabled by default so
 * owner-approved hub bindings can be registered dynamically later.
 */

export type HubShortcutTarget =
  | 'merchant'
  | 'gaffer'
  | 'supervisor'
  | 'stash'
  | 'telemetry'
  | 'proving_bay'
  | 'warp_gate'
  | 'weapon_rack'
  | 'hologram';

export interface HubShortcutBinding {
  readonly id: string;
  readonly label: string;
  readonly code: string;
  readonly target: HubShortcutTarget;
  readonly enabled?: boolean;
  readonly requiresShift?: boolean;
  readonly requiresAlt?: boolean;
}

export interface HubShortcutKeyEvent {
  readonly code: string;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly target?: EventTarget | null;
  readonly preventDefault?: () => void;
}

export interface HubShortcutRegistryOptions {
  readonly onTrigger: (target: HubShortcutTarget, binding: HubShortcutBinding) => void;
  readonly isHubActive: () => boolean;
  readonly isInputCaptured: () => boolean;
}

export interface HubShortcutRegistry {
  register(binding: HubShortcutBinding): () => void;
  unregister(id: string): boolean;
  setEnabled(id: string, enabled: boolean): boolean;
  listBindings(): readonly HubShortcutBinding[];
  handleKeyDown(e: HubShortcutKeyEvent): boolean;
  dispose(): void;
}

interface StoredBinding {
  readonly id: string;
  readonly label: string;
  readonly code: string;
  readonly target: HubShortcutTarget;
  enabled: boolean;
  readonly requiresShift: boolean;
  readonly requiresAlt: boolean;
}

function isFormOrEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: unknown; isContentEditable?: unknown };
  if (typeof el.tagName === 'string') {
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return true;
    }
  }
  return el.isContentEditable === true;
}

function toPublicBinding(entry: StoredBinding): HubShortcutBinding {
  return {
    id: entry.id,
    label: entry.label,
    code: entry.code,
    target: entry.target,
    enabled: entry.enabled,
    requiresShift: entry.requiresShift,
    requiresAlt: entry.requiresAlt,
  };
}

/** Creates an empty, pluggable Hub Shortcut Registry. */
export function createHubShortcutRegistry(options: HubShortcutRegistryOptions): HubShortcutRegistry {
  const { onTrigger, isHubActive, isInputCaptured } = options;
  const byId = new Map<string, StoredBinding>();
  const ordered: StoredBinding[] = [];

  const unregister = (id: string): boolean => {
    const entry = byId.get(id);
    if (!entry) return false;
    byId.delete(id);
    const idx = ordered.indexOf(entry);
    if (idx >= 0) ordered.splice(idx, 1);
    return true;
  };

  const register = (binding: HubShortcutBinding): (() => void) => {
    if (!binding.id || binding.id.trim().length === 0) {
      throw new Error('Hub shortcut id must be a non-empty string');
    }
    if (byId.has(binding.id)) {
      throw new Error(`Hub shortcut "${binding.id}" is already registered`);
    }
    if (!binding.code || binding.code.trim().length === 0) {
      throw new Error(`Hub shortcut "${binding.id}" code must be a non-empty string`);
    }

    const stored: StoredBinding = {
      id: binding.id,
      label: binding.label,
      code: binding.code,
      target: binding.target,
      enabled: binding.enabled ?? true,
      requiresShift: Boolean(binding.requiresShift),
      requiresAlt: Boolean(binding.requiresAlt),
    };

    byId.set(stored.id, stored);
    ordered.push(stored);

    return () => {
      if (byId.get(stored.id) === stored) {
        unregister(stored.id);
      }
    };
  };

  const setEnabled = (id: string, enabled: boolean): boolean => {
    const entry = byId.get(id);
    if (!entry) return false;
    entry.enabled = enabled;
    return true;
  };

  const listBindings = (): readonly HubShortcutBinding[] => ordered.map(toPublicBinding);

  const handleKeyDown = (e: HubShortcutKeyEvent): boolean => {
    if (!isHubActive()) return false;
    if (isInputCaptured()) return false;
    if (isFormOrEditableTarget(e.target)) return false;
    if (e.ctrlKey || e.metaKey) return false;
    if (!e.code) return false;

    const shift = Boolean(e.shiftKey);
    const alt = Boolean(e.altKey);

    for (const entry of ordered) {
      if (!entry.enabled) continue;
      if (entry.code !== e.code) continue;
      if (entry.requiresShift !== shift || entry.requiresAlt !== alt) continue;

      e.preventDefault?.();
      onTrigger(entry.target, toPublicBinding(entry));
      return true;
    }

    return false;
  };

  const dispose = (): void => {
    byId.clear();
    ordered.length = 0;
  };

  return {
    register,
    unregister,
    setEnabled,
    listBindings,
    handleKeyDown,
    dispose,
  };
}
