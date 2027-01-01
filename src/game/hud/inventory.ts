/**
 * Unified 3-column Character, Gear, Augmentations & Inventory sheet:
 * - Left column: K-04 live rig preview (WebGPU/WebGL 2 with 2D SVG fallback), Unit Level & XP bar,
 *   Chassis Profile badge (never "class"), core stats, and collapsible Detailed Stats Drawer.
 * - Center column: 6 Paperdoll equipment slots with --ui-rarity-* borders, item level, socket pips,
 *   and inline Augmentation Socket Drawer for one-click socket/unsocket.
 * - Right column: Grid/List 40-cell bag with ALL/GEAR/AUGMENTATIONS/JUNK filters, deterministic
 *   RARITY/POWER/SLOT sorting, Side-by-Side Comparison Tooltip with green/red deltas, mark-as-junk &
 *   Quick Salvage Junk, and persistent Scrip/Tape/Redactions currency footer.
 * - Pluggable tabs and side drawers via `sheetRegistry.ts`.
 *
 * The parts are in `inventory/`; this file keeps the import path and the exports.
 */

import './character/character.css';
import './character/characterScreen.css';
import './character/characterComparison.css';

export { createInventory } from './inventory/panel';
export type { InventoryPanel } from './inventory/types';
