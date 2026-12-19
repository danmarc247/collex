/**
 * Contract for one debug-view tab module under src/game/hud/debug/.
 *
 * A tab is mounted only when it is opened and disposed when another tab opens or the view
 * closes, so a closed debug view does no work. Tabs never write game state.
 */
import type { HudIntents, HudState } from '../state';

export interface DebugTabContext {
  intents?: HudIntents;
  /** Writes one line to the debug view's log bar. */
  log(msg: string): void;
}

export interface DebugTabInstance {
  el: HTMLElement;
  /** Called with the HUD state while this tab is open (at most once per frame). */
  update?(s: HudState): void;
  dispose?(): void;
}

export type DebugTabMount = (ctx: DebugTabContext) => DebugTabInstance;
