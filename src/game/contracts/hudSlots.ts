/** Typed HUD widget slot contracts shared across HUD registration and external overlay widgets. */

export type HudZoneSlot = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br' | 'overlay';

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
