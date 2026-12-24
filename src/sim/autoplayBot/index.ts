/**
 * Pure deterministic autonomous playthrough bot (`src/sim/autoplayBot/index.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Inspects `Sim` state and emits standard `Actions` frames for combat, kiting/dodging,
 * loot pickup, BFS frontier exploration, stall backtracking, and exit extraction.
 *
 * The parts are in `autoplayBot/`; this file keeps the import path and the exports.
 */

export { runAutoplayZone } from './runZone';
export { createAutoplayBotState } from './state';
export { stepAutoplayBot } from './stepBot';
export type {
  AutoplayBotState,
  AutoplayMode,
  AutoplayTarget,
  RunAutoplayZoneOptions,
  RunAutoplayZoneResult,
} from './types';
