/**
 * Read-only Swiss-brutalist Stash Locker, Loadout Presets & Quick-Prep HUD Panel
 * (`src/game/hud/stashPanel.ts`).
 *
 * Renders the Outpost-04 persistent 3-tab × 40-slot stash locker, 3 quick-swap loadout
 * preset rows, and 1-click quick-prep / bulk-scrap service bar from pure view-model
 * data without mutating ECS or simulation state. All interactions emit callbacks.
 *
 * The parts are in `stashPanel/`; this file keeps the import path and the exports.
 */

export { createStashPanel } from './stashPanel/panel';
export type {
  BulkScrapPreview,
  StashData,
  StashPanel,
  StashPanelCallbacks,
  StashPanelViewModel,
} from './stashPanel/types';
