/**
 * Read-only Swiss-brutalist Sector Clearance Gauge & Sector 1 Zone Overview HUD (`src/game/hud/sectorClearanceHud.ts`).
 *
 * Exports:
 *  - `createSectorClearanceHud(root?)`: top-center clearance progress bar (`0%..100%`),
 *    remaining hostile counter, straggler cleanup badge, 2-second boss summon telegraph banner,
 *    clean yield/hide when `bossState === 'boss_active'` (handing off to `bossHud.ts`),
 *    and extraction gate unlock badge when `exitGateUnlocked === true`.
 *  - `createSector1OverviewChecklist(root?)`: Sector 01 3-zone clearance checklist
 *    (`corroded_noir`, `subdeck_media`, `cyanotype_vault`), summary counter,
 *    and Outpost II lock badge (zone lock, pre-exit Kroll transit authorization gate, and unlocked states).
 *
 * Pure HUD view: never reads or mutates ECS, save, or simulation state directly.
 *
 * The parts are in `sectorClearanceHud/`; this file keeps the import path and the exports.
 */

export { createSectorClearanceHud } from './sectorClearanceHud/gauge';
export { createSector1OverviewChecklist } from './sectorClearanceHud/overviewChecklist';
export type {
  FloorDescentHudState,
  Outpost2GateState,
  Sector1OverviewChecklist,
  Sector1OverviewSnapshot,
  Sector1OverviewZoneEntry,
  SectorClearanceHud,
  SectorClearanceHudInput,
} from './sectorClearanceHud/types';
export {
  SECTOR_1_ZONE_IDS,
  SECTOR_1_ZONE_LABELS,
  type Sector1ZoneId,
  type Sector1ZoneStatus,
} from './sectorClearanceHud/zones';
