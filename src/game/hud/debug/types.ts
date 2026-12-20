/**
 * Contract for one debug-view tab module under src/game/hud/debug/.
 *
 * A tab is mounted only when it is opened and disposed when another tab opens or the view
 * closes, so a closed debug view does no work. Tabs never write game state.
 */
import type { HudIntents, HudState } from '../state';

export interface DebugStoreApi<T> {
  getState(): T;
  setState(partial: T | Partial<T>): void;
  subscribe(listener: () => void): () => void;
}

export type DebugStoreCreator = <T>(init: () => T) => DebugStoreApi<T>;

export interface DebugTabContext {
  intents?: HudIntents;
  /** Writes one line to the debug view's log bar. */
  log(msg: string): void;
  createStore?: DebugStoreCreator;
}

export interface DebugTabInstance {
  el: HTMLElement;
  /** Called with the HUD state while this tab is open (at most once per frame). */
  update?(s: HudState): void;
  dispose?(): void;
}

export type DebugTabMount = (ctx: DebugTabContext) => DebugTabInstance;
