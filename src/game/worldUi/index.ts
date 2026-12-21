export { renderTerminalCanvas } from './canvasRenderer';
export {
  TERMINAL_DISCONNECT_RADIUS,
  TERMINAL_INTERACT_RADIUS,
  TerminalInteractionController,
  type TerminalInteractionOptions,
  type TerminalUpdateContext,
} from './interactionController';
export {
  type NativeCanvasAdapterOptions,
  NativeCanvasWorldSpaceUIAdapter,
} from './nativeCanvasAdapter';
export {
  classifyEntropyBand,
  TerminalPresentationController,
  type TerminalPresentationOptions,
} from './presentation';
export { buildTerminalReadModel } from './readModel';
export {
  type ComplianceTerminalPlacement,
  ComplianceTerminalView,
  type ComplianceTerminalViewOptions,
  OUTPOST_04_TERMINAL_PLACEMENT,
  type ScreenUvHit,
} from './terminalView';
export {
  DEFAULT_TERMINAL_THEME,
  type EntropyPresentationBand,
  type TerminalEquippedEntry,
  type TerminalHitTarget,
  type TerminalLifecycleState,
  type TerminalMenuId,
  type TerminalMenuItem,
  type TerminalNavAction,
  type TerminalPresentation,
  type TerminalReadModel,
  type TerminalTheme,
  type WorldSpaceUIAdapter,
} from './types';
