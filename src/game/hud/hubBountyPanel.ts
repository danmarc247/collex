/**
 * Read-only Swiss-brutalist Sector 01 Dispatch & Bounty Board HUD Panel (`src/game/hud/hubBountyPanel.ts`).
 *
 * Renders:
 *  1. Active Shift Bounties (progress bars, ACTIVE/COMPLETED/CLAIMED status tags, scrip + tier badges, CLAIM button)
 *  2. Sector 01 Threat Dossier (active Rare affixes, VULC-9 SLAG CONSTRUCT phase warnings, Progressive Rarity ceiling & next milestone)
 *  3. Accessible modal chrome (role="dialog", aria-modal="true", >= 12px typography floor, WCAG-AA contrast, scoped <style>)
 *
 * Never mutates ECS or simulation state directly; user actions emit callbacks only.
 *
 * The parts are in `hubBountyPanel/`; this file keeps the import path and the exports.
 */

export { createHubBountyPanel } from './hubBountyPanel/panel';
export { HUB_BOUNTY_PANEL_CSS, HUB_BOUNTY_PANEL_STYLE_TESTID } from './hubBountyPanel/styles';
export type { HubBountyPanel, HubBountyPanelCallbacks, WingDeploymentOption } from './hubBountyPanel/types';
