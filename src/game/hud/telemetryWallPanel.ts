/**
 * Read-only Outpost-04 Telemetry & Trophy Wall HUD Panel (`src/game/hud/telemetryWallPanel.ts`).
 *
 * Swiss-brutalist accessible modal (`role="dialog"`) displaying:
 *  1. Sector 01 3-Zone Clearance Matrix (`0/3..3/3` nodes for `Corroded Noir`,
 *     `Subdeck Media`, `Cyanotype Vault` with CLEARED / LOCKED badges)
 *  2. Neutralized Rares counter, Sector 01 Zone Boss Plaques (`THE RORSCHACH AUDITOR`,
 *     `DECK-05 SOVEREIGN`, `PRUSSIAN ARCHITECT`) (`PENDING` vs `NEUTRALIZED`), and
 *     Fastest Extraction duration (`formatTicksAsShiftDuration`)
 *  3. Active Operator Debrief Status (`Pell`, `Solis`, `Kroll` with `!` unread indicators)
 *  4. Accessible Close button emitting `onClose()` (plus Escape dismissal & Tab trapping)
 *
 * Pure HUD view: never reads or mutates ECS, save, or simulation state directly.
 *
 * The parts are in `telemetryWallPanel/`; this file keeps the import path and the exports.
 */

export {
  SECTOR_01_ZONE_DIRECTORY,
  TELEMETRY_WALL_BOSS_NAME,
  TELEMETRY_WALL_BOSS_NAMES,
  TELEMETRY_WALL_SECTOR2_BOSS_NAMES,
  type TelemetryWallZoneMeta,
} from './telemetryWallPanel/directory.data';
export { createTelemetryWallPanel } from './telemetryWallPanel/panel';
export type { TelemetryWallPanel, TelemetryWallPanelOptions } from './telemetryWallPanel/types';
