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
 */
import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../sim/content/contracts';
import {
  type DebriefBeaconsSnapshot,
  formatTicksAsShiftDuration,
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  type HubOperatorId,
  type HubTelemetryWall,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_ZONE_IDS,
  type Sector01ZoneId,
  SECTOR_01_ZONE_DIRECTORY as SIM_SECTOR_01_ZONE_DIRECTORY,
} from '../../sim/npc/hubProgression';
import {
  OUTPOST_02_OPERATOR_DIRECTORY,
  SECTOR_02_ZONE_DIRECTORY,
  SECTOR_02_ZONE_IDS,
} from '../contracts/outpostSnapshots';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, toggleClass, trapTab } from './dom';

export const TELEMETRY_WALL_SECTOR2_BOSS_NAMES = Object.freeze([
  'MONOLITH ARBITER',
  'COPPER-OXIDE PRIME',
  'AMBER MANIFOLD',
  'COBALT LEVIATHAN',
] as const);

export const TELEMETRY_WALL_BOSS_NAMES = Object.freeze([
  'THE RORSCHACH AUDITOR',
  'DECK-05 SOVEREIGN',
  'PRUSSIAN ARCHITECT',
] as const);

export const TELEMETRY_WALL_BOSS_NAME = TELEMETRY_WALL_BOSS_NAMES.join(' · ');

export interface TelemetryWallZoneMeta {
  readonly id: Sector01ZoneId;
  readonly code: string;
  readonly label: string;
  readonly bossName: string;
}

export const SECTOR_01_ZONE_DIRECTORY: Readonly<Record<Sector01ZoneId, TelemetryWallZoneMeta>> =
  SIM_SECTOR_01_ZONE_DIRECTORY;

const LEGACY_WING_TO_ZONE: Readonly<Record<string, Sector01ZoneId>> = Object.freeze({
  wing_01_intake: 'corroded_noir',
  wing_02_conduit: 'subdeck_media',
  wing_03_sump: 'subdeck_media',
  wing_04_vault: 'cyanotype_vault',
  wing_05_capstone: 'cyanotype_vault',
});

export interface TelemetryWallPanelOptions {
  readonly onClose?: () => void;
  readonly root?: HTMLElement | null;
  readonly visible?: boolean;
}

export interface TelemetryWallPanel {
  readonly el: HTMLElement;
  update(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

const TELEMETRY_WALL_STYLE_TESTID = 'telemetry-wall-style';

const TELEMETRY_WALL_CSS = `
.telemetry-wall-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 40;
  width: min(760px, calc(100vw - 24px));
  max-height: calc(100vh - 28px);
  display: flex;
  flex-direction: column;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #4a4e58;
  border-top: 2px solid #18e0d0;
  border-radius: 0;
  pointer-events: auto;
  box-sizing: border-box;
  overflow: hidden;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
}
.telemetry-wall-panel[hidden] {
  display: none !important;
}
.telemetry-wall-panel *,
.telemetry-wall-panel *::before,
.telemetry-wall-panel *::after {
  box-sizing: border-box;
}
.twp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: #0a0a0c;
  border-bottom: 1px solid #3a3d45;
}
.twp-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.twp-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #18e0d0;
}
.twp-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #f5f5f7;
  line-height: 1.2;
}
.twp-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.twp-mode-tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border: 1px solid #3a3d45;
  background: #121318;
  color: #b4b4be;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.twp-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid #f5f5f7;
  border-radius: 0;
  background: #000000;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.twp-close:hover {
  background: #f5f5f7;
  color: #000000;
}
.twp-close:focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 2px;
}
.twp-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  overflow-y: auto;
}
.twp-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
}
.twp-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 6px;
  border-bottom: 1px solid #2b2d34;
}
.twp-section-title {
  margin: 0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #d6d8df;
}
.twp-section-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #18e0d0;
}
.twp-section-summary.is-clear {
  color: #b4b4be;
}
.twp-section-summary.is-alert {
  color: #ffb347;
}
.twp-wing-grid {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: 8px;
}
.twp-wing-node {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  background: #111216;
  border: 1px solid #3a3d45;
  border-left: 3px solid #4a4e58;
}
.twp-wing-node.is-cleared {
  background: #071918;
  border-color: #1b6660;
  border-left-color: #18e0d0;
}
.twp-wing-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.twp-wing-code {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: #d6d8df;
}
.twp-wing-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1px solid #4a4e58;
  background: #000000;
  color: #b4b4be;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  line-height: 1.2;
}
.twp-wing-node.is-cleared .twp-wing-badge {
  border-color: #18e0d0;
  background: #18e0d0;
  color: #000000;
}
.twp-wing-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.twp-wing-node.is-locked .twp-wing-name {
  color: #b4b4be;
}
.twp-metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 560px) {
  .twp-metrics-grid {
    grid-template-columns: 1fr;
  }
}
.twp-stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: #111216;
  border: 1px solid #3a3d45;
}
.twp-stat-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #b4b4be;
}
.twp-stat-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  color: #f5f5f7;
}
.twp-stat-sub {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #b4b4be;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.twp-boss-plaque {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: #14080b;
  border: 1px solid #6b1d29;
  border-left: 3px solid #ff5c72;
}
.twp-boss-plaque.is-neutralized {
  background: #071918;
  border-color: #1b6660;
  border-left-color: #18e0d0;
}
.twp-boss-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.twp-boss-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #d6d8df;
}
.twp-boss-status {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid #ff5c72;
  background: #3a0710;
  color: #ffd6dc;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.twp-boss-plaque.is-neutralized .twp-boss-status {
  border-color: #18e0d0;
  background: #18e0d0;
  color: #000000;
}
.twp-boss-name {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.twp-boss-detail {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #d6d8df;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.twp-boss-roster {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 6px;
}
.twp-boss-entry {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 9px;
  background: #111216;
  border: 1px solid #3a3d45;
  border-left: 3px solid #6b1d29;
}
.twp-boss-entry.is-neutralized {
  background: #071918;
  border-color: #1b6660;
  border-left-color: #18e0d0;
}
.twp-boss-entry-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.twp-boss-entry-zone {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #b4b4be;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.twp-boss-entry-badge {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: #ffd6dc;
}
.twp-boss-entry.is-neutralized .twp-boss-entry-badge {
  color: #18e0d0;
}
.twp-boss-entry-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.twp-debrief-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.twp-debrief-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 8px 10px;
  background: #111216;
  border: 1px solid #3a3d45;
  border-left: 3px solid #4a4e58;
}
.twp-debrief-row.is-unread {
  background: #171207;
  border-color: #6b4e16;
  border-left-color: #ffb347;
}
.twp-debrief-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.twp-debrief-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.twp-debrief-callsign {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: #18e0d0;
}
.twp-debrief-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.twp-debrief-role {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #b4b4be;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.twp-debrief-state {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.twp-debrief-marker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border: 1px solid #ffb347;
  background: #ffb347;
  color: #000000;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
}
.twp-debrief-marker[hidden] {
  display: none !important;
}
.twp-debrief-status {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #b4b4be;
}
.twp-debrief-row.is-unread .twp-debrief-status {
  color: #ffb347;
}
`;

interface ZoneNodeRef {
  readonly id: Sector01ZoneId;
  readonly root: HTMLElement;
  readonly badge: HTMLElement;
}

interface BossEntryRef {
  readonly id: Sector01ZoneId;
  readonly root: HTMLElement;
  readonly status: HTMLElement;
}

interface DebriefRowRef {
  readonly id: HubOperatorId;
  readonly root: HTMLElement;
  readonly marker: HTMLElement;
  readonly status: HTMLElement;
}

function detachNode(node: { remove?: () => void; parentElement?: HTMLElement | null } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement;
  if (parent && typeof parent.removeChild === 'function') {
    parent.removeChild(node as unknown as Node);
  }
}

function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host =
    (document.head as HTMLElement | null | undefined) ??
    fallbackRoot ??
    (document.body as HTMLElement | null | undefined) ??
    null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', TELEMETRY_WALL_STYLE_TESTID);
  styleEl.textContent = TELEMETRY_WALL_CSS;
  host.append(styleEl);
  return styleEl;
}

function resolveClearedZoneSet(wall: HubTelemetryWall | null | undefined): Set<Sector01ZoneId> {
  const cleared = new Set<Sector01ZoneId>();
  if (!wall) return cleared;

  if (Array.isArray(wall.clearedZoneIds) && wall.clearedZoneIds.length > 0) {
    for (const id of wall.clearedZoneIds) {
      if ((SECTOR_01_ZONE_IDS as readonly string[]).includes(id)) {
        cleared.add(id);
      }
    }
  } else if (Array.isArray(wall.clearedWingIds) && wall.clearedWingIds.length > 0) {
    for (const wid of wall.clearedWingIds) {
      const mapped = LEGACY_WING_TO_ZONE[wid];
      if (mapped) cleared.add(mapped);
    }
  }

  const rawCount = wall.zonesCleared ?? wall.wingsCleared;
  const targetCount = Number.isFinite(rawCount)
    ? Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(rawCount)))
    : 0;
  for (const id of SECTOR_01_ZONE_IDS) {
    if (cleared.size >= targetCount) break;
    cleared.add(id);
  }
  return cleared;
}

function formatRaresValue(raresNeutralized: number | undefined): string {
  const clean =
    typeof raresNeutralized === 'number' && Number.isFinite(raresNeutralized)
      ? Math.max(0, Math.floor(raresNeutralized))
      : 0;
  return String(clean).padStart(2, '0');
}

/**
 * Creates the read-only Outpost-04 Telemetry & Trophy Wall modal panel.
 * Callers pass `{ onClose }` and drive updates via `update(wall, debriefs)` and `setVisible(on)`.
 */
export function createTelemetryWallPanel(options?: TelemetryWallPanelOptions): TelemetryWallPanel {
  const onClose = options?.onClose;
  const root = options?.root ?? null;
  const injectedStyle = mountScopedStyle(root);

  const titleEl = h('h2', {
    class: 'twp-title',
    id: 'telemetry-wall-title',
    'data-testid': 'telemetry-wall-title',
    text: 'TELEMETRY & TROPHY WALL',
  });

  const closeBtn = h('button', {
    type: 'button',
    class: 'twp-close',
    'data-testid': 'telemetry-wall-close',
    'aria-label': 'Close telemetry and trophy wall',
    text: 'CLOSE [ESC]',
  });

  const kickerEl = h('div', { class: 'twp-kicker', text: 'OUTPOST-04 // SECTOR 01 TELEMETRY' });

  const header = h(
    'header',
    { class: 'twp-header' },
    h('div', { class: 'twp-title-group' }, kickerEl, titleEl),
    h('div', { class: 'twp-actions' }, h('span', { class: 'twp-mode-tag', text: 'READ-ONLY' }), closeBtn),
  );

  // 1. Sector 01 3-Zone Clearance Matrix
  const wingSummaryEl = h('span', {
    class: 'twp-section-summary',
    'data-testid': 'telemetry-wall-wings-summary',
    text: `0/${SECTOR_01_TOTAL_ZONES} CLEARED`,
  });

  const zoneNodes: ZoneNodeRef[] = SECTOR_01_ZONE_IDS.map((zoneId) => {
    const meta = SECTOR_01_ZONE_DIRECTORY[zoneId];
    const badge = h('span', {
      class: 'twp-wing-badge',
      'data-testid': `telemetry-wall-zone-badge-${zoneId}`,
      text: '[--] LOCKED',
    });
    const node = h(
      'li',
      {
        class: 'twp-wing-node is-locked',
        'data-testid': `telemetry-wall-zone-${zoneId}`,
        'data-zone-id': zoneId,
        'data-cleared': 'false',
      },
      h('div', { class: 'twp-wing-top' }, h('span', { class: 'twp-wing-code', text: meta.code }), badge),
      h('div', { class: 'twp-wing-name', text: meta.label }),
    );
    return { id: zoneId, root: node, badge };
  });

  const wingsSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-wings-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-wings-heading',
        text: 'SECTOR 01 CLEARANCE MATRIX',
      }),
      wingSummaryEl,
    ),
    h(
      'ul',
      { class: 'twp-wing-grid', 'data-testid': 'telemetry-wall-wings' },
      ...zoneNodes.map((n) => n.root),
    ),
  );

  // 2. Neutralized Rares, Fastest Extraction, and Capstone Boss Plaque
  const raresValueEl = h('div', {
    class: 'twp-stat-value',
    'data-testid': 'telemetry-wall-rares',
    text: '00',
  });
  const raresCard = h(
    'div',
    { class: 'twp-stat-card', 'data-testid': 'telemetry-wall-rares-card' },
    h('div', { class: 'twp-stat-label', text: 'NEUTRALIZED RARES' }),
    raresValueEl,
    h('div', { class: 'twp-stat-sub', text: 'HIGH-THREAT SPECIMENS LOGGED' }),
  );

  const extractionDurationEl = h('div', {
    class: 'twp-stat-value',
    'data-testid': 'telemetry-wall-extraction-duration',
    text: '--:--.--',
  });
  const extractionTicksEl = h('div', {
    class: 'twp-stat-sub',
    'data-testid': 'telemetry-wall-extraction-ticks',
    text: 'NO EXTRACTION LOGGED',
  });
  const extractionCard = h(
    'div',
    { class: 'twp-stat-card', 'data-testid': 'telemetry-wall-extraction-card' },
    h('div', { class: 'twp-stat-label', text: 'FASTEST EXTRACTION' }),
    extractionDurationEl,
    extractionTicksEl,
  );

  const bossStatusEl = h('span', {
    class: 'twp-boss-status',
    'data-testid': 'telemetry-wall-boss-status',
    text: 'PENDING',
  });
  const bossNameEl = h('div', {
    class: 'twp-boss-name',
    'data-testid': 'telemetry-wall-boss-name',
    text: TELEMETRY_WALL_BOSS_NAME,
  });
  const bossDetailEl = h('div', {
    class: 'twp-boss-detail',
    'data-testid': 'telemetry-wall-boss-detail',
    text: 'SECTOR 01 BOSS PLAQUES // CONTAINMENT UNCLEARED',
  });
  const bossEntries: BossEntryRef[] = SECTOR_01_ZONE_IDS.map((zoneId) => {
    const meta = SECTOR_01_ZONE_DIRECTORY[zoneId];
    const status = h('span', {
      class: 'twp-boss-entry-badge',
      'data-testid': `telemetry-wall-boss-status-${zoneId}`,
      text: 'PENDING',
    });
    const entry = h(
      'li',
      {
        class: 'twp-boss-entry is-pending',
        'data-testid': `telemetry-wall-boss-${zoneId}`,
        'data-defeated': 'false',
      },
      h(
        'div',
        { class: 'twp-boss-entry-top' },
        h('span', { class: 'twp-boss-entry-zone', text: `${meta.code} · ${meta.label}` }),
        status,
      ),
      h('div', { class: 'twp-boss-entry-name', text: meta.bossName }),
    );
    return { id: zoneId, root: entry, status };
  });
  const bossPlaqueEl = h(
    'div',
    {
      class: 'twp-boss-plaque is-pending',
      'data-testid': 'telemetry-wall-boss-plaque',
      'data-defeated': 'false',
    },
    h(
      'div',
      { class: 'twp-boss-top' },
      h('span', { class: 'twp-boss-kicker', text: 'SECTOR 01 BOSS PLAQUES' }),
      bossStatusEl,
    ),
    bossNameEl,
    bossDetailEl,
    h(
      'ul',
      { class: 'twp-boss-roster', 'data-testid': 'telemetry-wall-boss-roster' },
      ...bossEntries.map((b) => b.root),
    ),
  );

  const metricsSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-metrics-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-metrics-heading',
        text: 'COMBAT & EXTRACTION RECORD',
      }),
    ),
    h('div', { class: 'twp-metrics-grid' }, raresCard, extractionCard, bossPlaqueEl),
  );

  // 3. Active Operator Debrief Status (`Pell`, `Solis`, `Kroll`)
  const debriefSummaryEl = h('span', {
    class: 'twp-section-summary is-clear',
    'data-testid': 'telemetry-wall-debrief-summary',
    text: 'ALL CHANNELS CLEAR',
  });

  const debriefRows: DebriefRowRef[] = HUB_OPERATOR_IDS.map((opId) => {
    const desc = HUB_OPERATOR_DIRECTORY[opId];
    const marker = h('span', {
      class: 'twp-debrief-marker',
      'data-testid': `telemetry-wall-debrief-marker-${opId}`,
      'aria-label': `${desc.displayName} unread debrief`,
      hidden: true,
      text: '!',
    });
    setHidden(marker, true);

    const status = h('span', {
      class: 'twp-debrief-status',
      'data-testid': `telemetry-wall-debrief-status-${opId}`,
      text: 'CLEAR',
    });

    const row = h(
      'li',
      {
        class: 'twp-debrief-row is-clear',
        'data-testid': `telemetry-wall-debrief-${opId}`,
        'data-operator-id': opId,
        'data-unread': 'false',
      },
      h(
        'div',
        { class: 'twp-debrief-info' },
        h(
          'div',
          { class: 'twp-debrief-identity' },
          h('span', { class: 'twp-debrief-callsign', text: desc.callsign }),
          h('span', { class: 'twp-debrief-name', text: desc.displayName }),
        ),
        h('div', { class: 'twp-debrief-role', text: `${desc.roleLabel} · ${desc.bayLabel}` }),
      ),
      h('div', { class: 'twp-debrief-state' }, marker, status),
    );
    return { id: opId, root: row, marker, status };
  });

  const debriefSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-debriefs-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-debriefs-heading',
        text: 'OPERATOR DEBRIEF STATUS',
      }),
      debriefSummaryEl,
    ),
    h(
      'ul',
      { class: 'twp-debrief-list', 'data-testid': 'telemetry-wall-debriefs' },
      ...debriefRows.map((r) => r.root),
    ),
  );

  // 4. Sector 02 Foundry Clearance, Boss Plaques & Outpost II Standing
  const s2ZoneSummaryEl = h('span', {
    class: 'twp-section-summary',
    'data-testid': 'telemetry-wall-sector2-summary',
    text: '0/3 CLEARED',
  });
  const s2StandingSummaryEl = h('div', {
    class: 'twp-stat-sub',
    'data-testid': 'telemetry-wall-sector2-standing',
    text: 'RESTOCK TIER 1 · STANDING T0 (0 PTS) · EXITS CLOSED',
  });

  interface Sector2ZoneNodeRef {
    readonly id: Sector2ZoneIdContract;
    readonly root: HTMLElement;
    readonly badge: HTMLElement;
  }
  const s2ZoneNodes: Sector2ZoneNodeRef[] = SECTOR_02_ZONE_IDS.map((zoneId) => {
    const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
    const badge = h('span', {
      class: 'twp-wing-badge',
      'data-testid': `telemetry-wall-s2-zone-badge-${zoneId}`,
      text: '[--] LOCKED',
    });
    const rootNode = h(
      'li',
      {
        class: 'twp-wing-node is-locked',
        'data-testid': `telemetry-wall-s2-zone-${zoneId}`,
        'data-zone-id': zoneId,
        'data-cleared': 'false',
      },
      h('div', { class: 'twp-wing-top' }, h('span', { class: 'twp-wing-code', text: meta.code }), badge),
      h('div', { class: 'twp-wing-name', text: meta.label }),
    );
    return { id: zoneId, root: rootNode, badge };
  });

  const s2BossRosterItems: Array<{
    readonly key: Sector2ZoneIdContract | 'capstone';
    readonly root: HTMLElement;
    readonly status: HTMLElement;
  }> = [
    ...SECTOR_02_ZONE_IDS.map((zoneId) => {
      const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
      const status = h('span', {
        class: 'twp-boss-entry-badge',
        'data-testid': `telemetry-wall-s2-boss-status-${zoneId}`,
        text: 'PENDING',
      });
      const item = h(
        'li',
        {
          class: 'twp-boss-entry is-pending',
          'data-testid': `telemetry-wall-s2-boss-${zoneId}`,
          'data-defeated': 'false',
        },
        h(
          'div',
          { class: 'twp-boss-entry-top' },
          h('span', { class: 'twp-boss-entry-zone', text: `${meta.code} · ${meta.label}` }),
          status,
        ),
        h('div', { class: 'twp-boss-entry-name', text: meta.bossName }),
      );
      return { key: zoneId, root: item, status };
    }),
    (() => {
      const status = h('span', {
        class: 'twp-boss-entry-badge',
        'data-testid': 'telemetry-wall-s2-boss-status-capstone',
        text: 'PENDING',
      });
      const item = h(
        'li',
        {
          class: 'twp-boss-entry is-pending',
          'data-testid': 'telemetry-wall-s2-boss-capstone',
          'data-defeated': 'false',
        },
        h(
          'div',
          { class: 'twp-boss-entry-top' },
          h('span', { class: 'twp-boss-entry-zone', text: 'S2-CAP · FOUNDRY CAPSTONE' }),
          status,
        ),
        h('div', { class: 'twp-boss-entry-name', text: 'COBALT LEVIATHAN' }),
      );
      return { key: 'capstone' as const, root: item, status };
    })(),
  ];

  const s2OperatorNodes = OUTPOST_02_OPERATOR_DIRECTORY.map((op) =>
    h(
      'li',
      {
        class: 'twp-debrief-row is-clear',
        'data-testid': `telemetry-wall-s2-op-${op.id}`,
      },
      h(
        'div',
        { class: 'twp-debrief-info' },
        h(
          'div',
          { class: 'twp-debrief-identity' },
          h('span', { class: 'twp-debrief-callsign', text: op.callsign }),
          h('span', { class: 'twp-debrief-name', text: op.displayName }),
        ),
        h('div', { class: 'twp-debrief-role', text: op.roleLabel }),
      ),
      h('div', { class: 'twp-debrief-state' }, h('span', { class: 'twp-debrief-status', text: 'ACTIVE' })),
    ),
  );

  const sector2Section = h(
    'section',
    {
      class: 'twp-section',
      'data-testid': 'telemetry-wall-sector2-section',
      'aria-labelledby': 'twp-sector2-heading',
      hidden: true,
    },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-sector2-heading',
        text: 'SECTOR 02 // FOUNDRY TELEMETRY & BOSS PLAQUES',
      }),
      s2ZoneSummaryEl,
    ),
    s2StandingSummaryEl,
    h(
      'ul',
      { class: 'twp-wing-grid', 'data-testid': 'telemetry-wall-s2-zones' },
      ...s2ZoneNodes.map((n) => n.root),
    ),
    h(
      'ul',
      { class: 'twp-boss-roster', 'data-testid': 'telemetry-wall-s2-boss-roster' },
      ...s2BossRosterItems.map((b) => b.root),
    ),
    h('ul', { class: 'twp-debrief-list', 'data-testid': 'telemetry-wall-s2-operators' }, ...s2OperatorNodes),
  );
  setHidden(sector2Section, true);

  const bodyEl = h(
    'div',
    { class: 'twp-body' },
    wingsSection,
    metricsSection,
    debriefSection,
    sector2Section,
  );

  const el = h(
    'section',
    {
      class: 'telemetry-wall-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'telemetry-wall-title',
      'data-testid': 'telemetry-wall-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    bodyEl,
  );

  let disposed = false;
  let visible = false;

  const emitClose = (): void => {
    if (disposed) return;
    onClose?.();
  };

  const onCloseClick = (): void => {
    emitClose();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      emitClose();
      return;
    }
    trapTab(el, e);
  };

  closeBtn.addEventListener?.('click', onCloseClick);
  el.addEventListener?.('keydown', onKeyDown);

  if (root) root.append(el);

  function setVisible(on: boolean): void {
    if (disposed) return;
    visible = Boolean(on);
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
    if (visible && typeof el.focus === 'function' && typeof closeBtn.focus === 'function') {
      focusFirst(el);
    }
  }

  function update(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth = 0,
  ): void {
    if (disposed) return;

    const isOutpost2 = hubDepth === 1;
    setAttr(el, 'data-hub-depth', String(hubDepth));
    setText(kickerEl, isOutpost2 ? 'OUTPOST II // SECTOR 02 TELEMETRY' : 'OUTPOST-04 // SECTOR 01 TELEMETRY');
    setText(titleEl, isOutpost2 ? 'FOUNDRY TELEMETRY & CLEARANCE WALL' : 'TELEMETRY & TROPHY WALL');
    setHidden(wingsSection, isOutpost2);
    setHidden(metricsSection, isOutpost2);
    setHidden(debriefSection, isOutpost2);

    const showSector2 = isOutpost2 || Boolean(outpost2);
    setHidden(sector2Section, !showSector2);
    if (showSector2) {
      const s2Cleared = new Set<string>(
        SECTOR_02_ZONE_IDS.filter((id) => outpost2?.zoneClearances?.[id] === 'cleared'),
      );
      const exitsAuthorized =
        s2Cleared.size >= SECTOR_02_ZONE_IDS.length || Boolean(outpost2?.capstoneDefeated);
      setText(s2ZoneSummaryEl, `${s2Cleared.size}/3 CLEARED`);
      setText(
        s2StandingSummaryEl,
        outpost2
          ? `RESTOCK TIER ${outpost2.restockTier} · STANDING T${outpost2.standingTier} (${outpost2.standingPoints} PTS) · ${exitsAuthorized ? 'EXITS AUTHORIZED' : 'EXITS SEALED'}`
          : 'RESTOCK TIER 1 · STANDING T1 (0 PTS) · EXITS SEALED',
      );
      for (const zNode of s2ZoneNodes) {
        const cleared = s2Cleared.has(zNode.id);
        toggleClass(zNode.root, 'is-cleared', cleared);
        toggleClass(zNode.root, 'is-locked', !cleared);
        setAttr(zNode.root, 'data-cleared', cleared ? 'true' : 'false');
        setText(zNode.badge, cleared ? '[OK] CLEARED' : '[--] LOCKED');
      }
      for (const bNode of s2BossRosterItems) {
        const defeated =
          bNode.key === 'capstone' ? Boolean(outpost2?.capstoneDefeated) : s2Cleared.has(bNode.key);
        toggleClass(bNode.root, 'is-neutralized', defeated);
        toggleClass(bNode.root, 'is-pending', !defeated);
        setAttr(bNode.root, 'data-defeated', defeated ? 'true' : 'false');
        setText(bNode.status, defeated ? 'NEUTRALIZED' : 'PENDING');
      }
    }

    // 1. Sector 01 3-Zone Clearance Matrix
    const clearedSet = resolveClearedZoneSet(wall);
    const clearedCount = clearedSet.size;
    setText(wingSummaryEl, `${clearedCount}/${SECTOR_01_TOTAL_ZONES} CLEARED`);
    setAttr(el, 'data-wings-cleared', String(clearedCount));
    setAttr(el, 'data-zones-cleared', String(clearedCount));

    for (const node of zoneNodes) {
      const isCleared = clearedSet.has(node.id);
      toggleClass(node.root, 'is-cleared', isCleared);
      toggleClass(node.root, 'is-locked', !isCleared);
      setAttr(node.root, 'data-cleared', isCleared ? 'true' : 'false');
      setText(node.badge, isCleared ? '[OK] CLEARED' : '[--] LOCKED');
    }

    // 2. Rares, Fastest Extraction, Sector 01 Zone Boss Plaques
    setText(raresValueEl, formatRaresValue(wall?.raresNeutralized));

    const ticks = wall?.fastestExtractionTicks;
    if (typeof ticks === 'number' && Number.isFinite(ticks) && ticks >= 0) {
      const cleanTicks = Math.floor(ticks);
      setText(extractionDurationEl, formatTicksAsShiftDuration(cleanTicks));
      setText(extractionTicksEl, `${cleanTicks} TICKS`);
    } else {
      setText(extractionDurationEl, '--:--.--');
      setText(extractionTicksEl, 'NO EXTRACTION LOGGED');
    }

    const bossDefeated = Boolean(wall?.bossDefeated);
    toggleClass(bossPlaqueEl, 'is-neutralized', bossDefeated);
    toggleClass(bossPlaqueEl, 'is-pending', !bossDefeated);
    setAttr(bossPlaqueEl, 'data-defeated', bossDefeated ? 'true' : 'false');
    setText(bossStatusEl, bossDefeated ? 'NEUTRALIZED' : 'PENDING');
    setText(bossNameEl, TELEMETRY_WALL_BOSS_NAME);
    setText(
      bossDetailEl,
      bossDefeated
        ? 'SECTOR 01 BOSS PLAQUES // PERMANENT RECORD LOGGED'
        : 'SECTOR 01 BOSS PLAQUES // CONTAINMENT UNCLEARED',
    );
    for (const entry of bossEntries) {
      const zoneDefeated = bossDefeated || clearedSet.has(entry.id);
      toggleClass(entry.root, 'is-neutralized', zoneDefeated);
      toggleClass(entry.root, 'is-pending', !zoneDefeated);
      setAttr(entry.root, 'data-defeated', zoneDefeated ? 'true' : 'false');
      setText(entry.status, zoneDefeated ? 'NEUTRALIZED' : 'PENDING');
    }

    // 3. Operator Debrief Status (`pell`, `solis`, `kroll`)
    let totalUnread = 0;
    for (const row of debriefRows) {
      const op = debriefs?.operators[row.id];
      const unreadCount =
        typeof op?.unreadCount === 'number' && Number.isFinite(op.unreadCount)
          ? Math.max(0, Math.floor(op.unreadCount))
          : 0;
      const hasUnread = Boolean(op?.hasUnread || unreadCount > 0 || op?.overheadMarker === '!');
      if (hasUnread) {
        totalUnread += unreadCount > 0 ? unreadCount : 1;
      }

      toggleClass(row.root, 'is-unread', hasUnread);
      toggleClass(row.root, 'is-clear', !hasUnread);
      setAttr(row.root, 'data-unread', hasUnread ? 'true' : 'false');
      setAttr(row.root, 'data-marker', hasUnread ? '!' : '');
      setHidden(row.marker, !hasUnread);
      setText(row.marker, '!');
      setText(row.status, hasUnread ? (unreadCount > 0 ? `${unreadCount} UNREAD` : 'UNREAD') : 'CLEAR');
    }

    const anyUnread = totalUnread > 0;
    toggleClass(debriefSummaryEl, 'is-alert', anyUnread);
    toggleClass(debriefSummaryEl, 'is-clear', !anyUnread);
    setText(debriefSummaryEl, anyUnread ? `${totalUnread} UNREAD` : 'ALL CHANNELS CLEAR');
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    closeBtn.removeEventListener?.('click', onCloseClick);
    el.removeEventListener?.('keydown', onKeyDown);
    detachNode(el);

    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.telemetry-wall-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  setVisible(Boolean(options?.visible));

  return { el, update, setVisible, dispose };
}
