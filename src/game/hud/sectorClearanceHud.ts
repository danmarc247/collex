/**
 * Read-only Swiss-brutalist Sector Clearance Gauge (`src/game/hud/sectorClearanceHud.ts`).
 *
 * Exports:
 *  - `createSectorClearanceHud(root?)`: top-center clearance progress bar (`0%..100%`),
 *    remaining hostile counter, straggler cleanup badge, 2-second boss summon telegraph banner,
 *    clean yield/hide when `bossState === 'boss_active'` (handing off to `bossHud.ts`),
 *    and extraction gate unlock badge when `exitGateUnlocked === true`.
 *
 * Pure HUD view: never reads or mutates ECS, save, or simulation state directly.
 *
 * The parts are in `sectorClearanceHud/`; this file keeps the import path and the exports.
 */

export { createSectorClearanceHud } from './sectorClearanceHud/gauge';
export type {
  FloorDescentHudState,
  SectorClearanceHud,
  SectorClearanceHudInput,
} from './sectorClearanceHud/types';
