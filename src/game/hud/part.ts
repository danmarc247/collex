/** Shared shapes of HUD modules: a Part owns one element and patches it from the store. */
import type { HudState } from './state';

export interface Part {
  el: HTMLElement;
  /** Called on every store change. Must be cheap: patch only what changed. */
  update(s: HudState): void;
  dispose?(): void;
}
