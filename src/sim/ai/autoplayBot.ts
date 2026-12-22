/**
 * Pure deterministic autonomous playthrough bot (`src/sim/ai/autoplayBot.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Inspects `Sim` state and emits standard `Actions` frames for combat, kiting/dodging,
 * loot pickup, BFS frontier exploration, stall backtracking, and exit extraction.
 *
 * The parts are in `autoplayBot/`; this file keeps the import path and the exports.
 */

export { runAutoplayZone } from './autoplayBot/runZone';
export { createAutoplayBotState } from './autoplayBot/state';
export { stepAutoplayBot } from './autoplayBot/stepBot';
export type {
  AutoplayBotState,
  AutoplayMode,
  AutoplayTarget,
  RunAutoplayZoneOptions,
  RunAutoplayZoneResult,
} from './autoplayBot/types';
