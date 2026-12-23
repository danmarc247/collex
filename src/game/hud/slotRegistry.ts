/**
 * Typed HUD widget slot registry: mounts widgets into fixed corner/edge/overlay
 * zone containers in deterministic order, propagates state updates, and handles
 * clean per-widget and full-registry disposal.
 */

export type HudZoneSlot = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br' | 'overlay';

export const HUD_ZONE_SLOTS: readonly HudZoneSlot[] = ['tl', 'tc', 'tr', 'bl', 'bc', 'br', 'overlay'];

const SLOT_INDEX: Record<HudZoneSlot, number> = {
  tl: 0,
  tc: 1,
  tr: 2,
  bl: 3,
  bc: 4,
  br: 5,
  overlay: 6,
};

export interface HudSlotWidget<TState = unknown> {
  readonly id: string;
  readonly slot: HudZoneSlot;
  readonly order: number;
  readonly el: HTMLElement;
  update(state: TState, prev: TState | null): void;
  dispose(): void;
}

export interface HudSlotWidgetDescriptor {
  readonly id: string;
  readonly slot: HudZoneSlot;
  readonly order: number;
}

export interface HudSlotRegistry<TState = unknown> {
  register(widget: HudSlotWidget<TState>): () => void;
  updateAll(state: TState, prev: TState | null): void;
  unregister(id: string): boolean;
  listWidgets(): readonly HudSlotWidgetDescriptor[];
  dispose(): void;
}

function compareWidgets<TState>(a: HudSlotWidget<TState>, b: HudSlotWidget<TState>): number {
  const slotDiff = SLOT_INDEX[a.slot] - SLOT_INDEX[b.slot];
  if (slotDiff !== 0) return slotDiff;
  const orderDiff = a.order - b.order;
  if (orderDiff !== 0) return orderDiff;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function detachElement(el: HTMLElement): void {
  if (typeof el.remove === 'function') {
    el.remove();
    return;
  }
  const parent = el.parentNode;
  if (parent && typeof parent.removeChild === 'function') {
    parent.removeChild(el);
  }
}

function mountInZone<TState>(
  zone: HTMLElement,
  widget: HudSlotWidget<TState>,
  ordered: readonly HudSlotWidget<TState>[],
  insertIndex: number,
): void {
  let anchor: HTMLElement | null = null;
  for (let i = insertIndex + 1; i < ordered.length; i++) {
    const candidate = ordered[i];
    if (!candidate || candidate.slot !== widget.slot) break;
    if (candidate.el.parentNode === zone || candidate.el.parentElement === zone) {
      anchor = candidate.el;
      break;
    }
  }
  if (anchor && typeof zone.insertBefore === 'function') {
    zone.insertBefore(widget.el, anchor);
  } else {
    zone.appendChild(widget.el);
  }
}

/** Creates a typed HUD widget slot registry bound to the seven HUD zone containers. */
export function createHudSlotRegistry<TState>(
  zones: Record<HudZoneSlot, HTMLElement>,
): HudSlotRegistry<TState> {
  const byId = new Map<string, HudSlotWidget<TState>>();
  // Copy on registration changes only. A dispatch can finish on the previous order.
  let ordered: HudSlotWidget<TState>[] = [];
  let disposed = false;

  const unregister = (id: string): boolean => {
    const widget = byId.get(id);
    if (!widget) return false;
    byId.delete(id);
    const idx = ordered.indexOf(widget);
    if (idx >= 0) ordered = ordered.toSpliced(idx, 1);
    try {
      widget.dispose();
    } finally {
      detachElement(widget.el);
    }
    return true;
  };

  const register = (widget: HudSlotWidget<TState>): (() => void) => {
    if (disposed) throw new Error('HUD slot registry is disposed');
    if (!widget.id) {
      throw new Error('HUD widget id must be a non-empty string');
    }
    if (byId.has(widget.id)) {
      throw new Error(`HUD widget "${widget.id}" is already registered`);
    }
    if (!Number.isFinite(widget.order)) {
      throw new Error(`HUD widget "${widget.id}" order must be a finite number`);
    }
    const zone = zones[widget.slot];
    if (!zone) {
      throw new Error(`Unknown HUD zone slot "${String(widget.slot)}"`);
    }

    let insertIndex = ordered.length;
    for (let i = 0; i < ordered.length; i++) {
      const existing = ordered[i];
      if (existing && compareWidgets(widget, existing) < 0) {
        insertIndex = i;
        break;
      }
    }

    // A custom element can synchronously register more widgets when it connects.
    byId.set(widget.id, widget);
    ordered = ordered.toSpliced(insertIndex, 0, widget);
    const off = () => {
      if (byId.get(widget.id) === widget) unregister(widget.id);
    };
    try {
      mountInZone(zone, widget, ordered, insertIndex);
      return off;
    } catch (error) {
      off();
      throw error;
    }
  };

  const updateAll = (state: TState, prev: TState | null): void => {
    const snapshot = ordered;
    for (const widget of snapshot) {
      if (snapshot === ordered || byId.get(widget.id) === widget) {
        widget.update(state, prev);
      }
    }
  };

  const listWidgets = (): readonly HudSlotWidgetDescriptor[] =>
    ordered.map((w) => ({ id: w.id, slot: w.slot, order: w.order }));

  const dispose = (): void => {
    disposed = true;
    const snapshot = ordered.toReversed();
    byId.clear();
    ordered = [];

    let firstError: unknown;
    let hasError = false;
    for (const widget of snapshot) {
      try {
        widget.dispose();
      } catch (err) {
        if (!hasError) {
          firstError = err;
          hasError = true;
        }
      } finally {
        detachElement(widget.el);
      }
    }
    if (hasError) throw firstError;
  };

  return {
    register,
    updateAll,
    unregister,
    listWidgets,
    dispose,
  };
}
