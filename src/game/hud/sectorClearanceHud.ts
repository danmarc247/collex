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
 */
import {
  BOSS_SUMMON_ALERT_TEXT,
  SECTOR_CLEARANCE_STEP_SECONDS,
  type SectorClearanceHudSnapshot,
} from '../../sim/systems/sectorClearance';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';

export const SECTOR_1_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneId = (typeof SECTOR_1_ZONE_IDS)[number];
export type Sector1ZoneStatus = 'uncleared' | 'in_progress' | 'cleared';

export const SECTOR_1_ZONE_LABELS: Readonly<Record<Sector1ZoneId, string>> = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
});

export interface Sector1OverviewZoneEntry {
  readonly id?: string;
  readonly zoneId?: string;
  readonly label?: string;
  readonly status: Sector1ZoneStatus;
  readonly bossDefeated?: boolean;
  readonly localBossDefeated?: boolean;
}

export type Outpost2GateState = 'locked_zones' | 'awaiting_exit_lore' | 'authorized_open';

export interface Sector1OverviewSnapshot {
  readonly zones?: readonly Sector1OverviewZoneEntry[];
  readonly clearedCount?: number;
  readonly totalCount?: number;
  readonly remainingZoneIds?: readonly string[];
  readonly canAccessOutpost2?: boolean;
  readonly outpost2Unlocked?: boolean;
  readonly outpost2GateState?: Outpost2GateState;
  readonly outpost2BlockPrompt?: string;
}

export interface FloorDescentHudState {
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly descentGateOpen: boolean;
  readonly extractionGateOpen: boolean;
  readonly sealedFloorsCount: number;
  readonly statusBanner?: string;
}

export type SectorClearanceHudInput = SectorClearanceHudSnapshot & {
  readonly floorDescent?: FloorDescentHudState;
};

export interface SectorClearanceHud {
  readonly el: HTMLElement;
  update(snap: SectorClearanceHudInput | null | undefined): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

export interface Sector1OverviewChecklist {
  readonly el: HTMLElement;
  update(overview: Sector1OverviewSnapshot | null | undefined): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

const STYLE_TESTID = 'sector-clearance-hud-style';
const STRAGGLER_BADGE_TEXT = 'CLEANUP PHASE — PINGING STRAGGLERS';
const EXIT_UNLOCKED_TEXT = 'EXIT GATE UNLOCKED';
const DESCENT_GATE_OPEN_TEXT = 'DESCENT GATE OPEN — NO BACKTRACK';
const EXTRACTION_GATE_UNLOCKED_TEXT = 'EXTRACTION GATE UNLOCKED';

const SECTOR_CLEARANCE_HUD_CSS = `
.sector-clearance-hud {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 24;
  width: min(340px, 100%, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 10px 8px;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  border-top: 2px solid #18e0d0;
  border-radius: 0;
  pointer-events: none;
  user-select: none;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.3;
  -webkit-font-smoothing: antialiased;
}
.sector-clearance-hud[hidden],
.sector1-overview[hidden] {
  display: none !important;
}
.sector-clearance-hud *,
.sector-clearance-hud *::before,
.sector-clearance-hud *::after,
.sector1-overview *,
.sector1-overview *::before,
.sector1-overview *::after {
  box-sizing: border-box;
}
.sector-clearance-hud.is-cleanup {
  border-top-color: #ffb347;
}
.sector-clearance-hud.is-telegraphing {
  border-top-color: #ff2442;
  border-color: #7a1929;
}
.sector-clearance-hud.is-exit-unlocked {
  border-top-color: #18e0d0;
}
.sc-bar-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.sc-floor-descent {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid #2b2e36;
}
.sc-floor-descent[hidden],
.sc-descent-pill[hidden],
.sc-extraction-pill[hidden],
.sc-floor-banner[hidden],
.sc-bar-group[hidden],
.sc-straggler-badge[hidden],
.sc-telegraph-banner[hidden],
.sc-exit-badge[hidden] {
  display: none !important;
}
.sc-floor-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.sc-floor-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  background: #0a0a0c;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-floor-descent.is-final-floor .sc-floor-badge {
  background: #1a070b;
  color: #ffd6dc;
  border-color: #ff4d67;
}
.sc-descent-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  background: #18e0d0;
  color: #000000;
  border: 1px solid #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sc-extraction-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  background: #ffb347;
  color: #000000;
  border: 1px solid #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sc-floor-banner {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #c4c7d0;
}
.sc-bar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.sc-clearance-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.sc-remaining-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c4c7d0;
}
.sc-track {
  width: 100%;
  height: 8px;
  padding: 1px;
  background: #000000;
  border: 1px solid #3a3d45;
}
.sc-fill {
  height: 100%;
  width: 0%;
  background: repeating-linear-gradient(90deg, #18e0d0 0 8px, #0d9488 8px 10px);
  transition: width 120ms linear;
}
.sector-clearance-hud.is-cleanup .sc-fill {
  background: repeating-linear-gradient(90deg, #ffb347 0 8px, #c47d1a 8px 10px);
}
/* No box of its own: hidden badges must not leave an empty row. */
.sc-badges {
  display: contents;
}
.sc-straggler-badge {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 3px 8px;
  background: #ffb347;
  color: #000000;
  border: 1px solid #ffb347;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-telegraph-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 8px;
  text-align: left;
  background: #8c0d20;
  color: #ffffff;
  border: 1px solid #ff4d67;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-telegraph-countdown {
  padding: 2px 8px;
  background: #000000;
  color: #ffffff;
  border: 1px solid #ff4d67;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.sc-exit-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  background: #18e0d0;
  color: #000000;
  border: 1px solid #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sector1-overview {
  width: min(440px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  border-top: 2px solid #f5f5f7;
  border-radius: 0;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.35;
  -webkit-font-smoothing: antialiased;
}
.s1o-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid #2b2e36;
}
.s1o-kicker {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #c4c7d0;
}
.s1o-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.s1o-zone-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.s1o-zone-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  background: #0a0a0c;
  border: 1px solid #2b2e36;
}
.s1o-zone-row.is-cleared {
  border-color: #157f77;
}
.s1o-zone-row.is-in-progress {
  border-color: #9e6b1e;
}
.s1o-zone-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.s1o-zone-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border: 1px solid #4a4e59;
  background: #141418;
  color: #d4d6de;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.s1o-zone-row.is-cleared .s1o-zone-badge {
  background: #18e0d0;
  border-color: #18e0d0;
  color: #000000;
}
.s1o-zone-row.is-in-progress .s1o-zone-badge {
  background: #ffb347;
  border-color: #ffb347;
  color: #000000;
}
.s1o-outpost-gate {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: #3a0710;
  color: #ffd6dc;
  border: 1px solid #ff4d67;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.4;
}
.s1o-outpost-gate.is-awaiting-exit-lore {
  background: #141108;
  color: #ffb347;
  border: 1px solid #ffb347;
  border-left: 3px solid #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
}
.s1o-outpost-gate.is-awaiting-exit-lore .s1o-outpost-remaining {
  color: #18e0d0;
}
.s1o-outpost-gate.is-unlocked {
  background: #18e0d0;
  color: #000000;
  border-color: #18e0d0;
}
.s1o-outpost-status {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.s1o-outpost-remaining {
  font-size: 12px;
  letter-spacing: 0.04em;
}
@media (prefers-reduced-motion: reduce) {
  .sc-fill {
    transition: none;
  }
}
`;

function detachNode(node: { remove?: () => void; parentElement?: unknown } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement as { children?: unknown[] } | null | undefined;
  if (parent && Array.isArray(parent.children)) {
    const idx = parent.children.indexOf(node);
    if (idx >= 0) parent.children.splice(idx, 1);
  }
}

function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function' ? host.querySelector(`[data-testid=${STYLE_TESTID}]`) : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', STYLE_TESTID);
  styleEl.textContent = SECTOR_CLEARANCE_HUD_CSS;
  host.append(styleEl);
  return styleEl;
}

function cleanupScopedStyleIfUnused(
  injectedStyle: HTMLStyleElement | null,
  fallbackRoot?: HTMLElement | null,
): void {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const remaining =
    document.querySelectorAll('.sector-clearance-hud').length +
    document.querySelectorAll('.sector1-overview').length;
  if (remaining > 0) return;

  const styleNode =
    injectedStyle ??
    (typeof document.head?.querySelector === 'function'
      ? (document.head.querySelector(`[data-testid=${STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null) ??
    (typeof fallbackRoot?.querySelector === 'function'
      ? (fallbackRoot.querySelector(`[data-testid=${STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null);
  detachNode(styleNode);
}

function applyVisible(el: HTMLElement, visible: boolean): void {
  setHidden(el, !visible);
  setAttr(el, 'data-visible', visible ? 'true' : 'false');
  setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
  setStyle(el, 'display', visible ? 'flex' : 'none');
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

function sanitizeCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/**
 * Creates the top-center Sector Clearance Gauge HUD widget and attaches it to `root`.
 * Yields cleanly to `bossHud.ts` while `bossState === 'boss_active'`.
 */
export function createSectorClearanceHud(root?: HTMLElement | null): SectorClearanceHud {
  const injectedStyle = mountScopedStyle(root);

  const floorBadgeEl = h('span', {
    class: 'sc-floor-badge',
    'data-testid': 'sector-clearance-floor-badge',
    text: 'FLOOR 1/1',
  });
  const descentPillEl = h('span', {
    class: 'sc-descent-pill',
    'data-testid': 'sector-clearance-descent-pill',
    hidden: true,
    text: DESCENT_GATE_OPEN_TEXT,
  });
  const extractionPillEl = h('span', {
    class: 'sc-extraction-pill',
    'data-testid': 'sector-clearance-extraction-pill',
    hidden: true,
    text: EXTRACTION_GATE_UNLOCKED_TEXT,
  });
  const floorBannerEl = h('span', {
    class: 'sc-floor-banner',
    'data-testid': 'sector-clearance-floor-banner',
    hidden: true,
    text: '',
  });
  const floorDescentEl = h(
    'div',
    {
      class: 'sc-floor-descent',
      'data-testid': 'sector-clearance-floor-descent',
      hidden: true,
    },
    h('div', { class: 'sc-floor-row' }, floorBadgeEl, descentPillEl, extractionPillEl),
    floorBannerEl,
  );

  const clearanceLabelEl = h('span', {
    class: 'sc-clearance-label',
    'data-testid': 'sector-clearance-label',
    text: 'CLEARANCE 0%',
  });
  const remainingEl = h('span', {
    class: 'sc-remaining-value',
    'data-testid': 'sector-clearance-remaining',
    text: 'REMAINING: 0',
  });
  const fillEl = h('div', {
    class: 'sc-fill',
    'data-testid': 'sector-clearance-fill',
  });
  const trackEl = h(
    'div',
    {
      class: 'sc-track',
      'data-testid': 'sector-clearance-track',
      role: 'progressbar',
      'aria-label': 'Sector clearance',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuenow': 0,
    },
    fillEl,
  );
  const barGroupEl = h(
    'div',
    {
      class: 'sc-bar-group',
      'data-testid': 'sector-clearance-bar-group',
    },
    h('div', { class: 'sc-bar-head' }, clearanceLabelEl, remainingEl),
    trackEl,
  );

  const stragglerBadgeEl = h('div', {
    class: 'sc-straggler-badge',
    'data-testid': 'sector-clearance-straggler-badge',
    hidden: true,
    text: STRAGGLER_BADGE_TEXT,
  });

  const telegraphTextEl = h('span', {
    class: 'sc-telegraph-text',
    'data-testid': 'sector-clearance-telegraph-text',
    text: BOSS_SUMMON_ALERT_TEXT,
  });
  const telegraphCountdownEl = h('span', {
    class: 'sc-telegraph-countdown',
    'data-testid': 'sector-clearance-telegraph-countdown',
    text: '2.0S',
  });
  const telegraphBannerEl = h(
    'div',
    {
      class: 'sc-telegraph-banner',
      'data-testid': 'sector-clearance-telegraph-banner',
      role: 'alert',
      hidden: true,
    },
    telegraphTextEl,
    telegraphCountdownEl,
  );

  const exitBadgeEl = h('div', {
    class: 'sc-exit-badge',
    'data-testid': 'sector-clearance-exit-badge',
    hidden: true,
    text: EXIT_UNLOCKED_TEXT,
  });

  const el = h(
    'div',
    {
      class: 'sector-clearance-hud',
      'data-testid': 'sector-clearance-hud',
      'data-visible': 'false',
      'data-boss-state': 'dormant',
      'data-yielded': 'false',
      'data-has-floor-descent': 'false',
      role: 'region',
      'aria-label': 'Sector clearance status',
      'aria-hidden': 'true',
      hidden: true,
    },
    floorDescentEl,
    barGroupEl,
    h('div', { class: 'sc-badges' }, stragglerBadgeEl, telegraphBannerEl, exitBadgeEl),
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;
  let lastFloorMemo: {
    visible: boolean;
    floorText: string;
    isFinalFloor: boolean;
    descentPillVisible: boolean;
    extractionPillVisible: boolean;
    bannerText: string;
    currentFloorAttr: string;
    totalFloorsAttr: string;
    sealedFloorsAttr: string;
    finalFloorAttr: string;
    descentOpenAttr: string;
    extractionOpenAttr: string;
  } = {
    visible: false,
    floorText: 'FLOOR 1/1',
    isFinalFloor: false,
    descentPillVisible: false,
    extractionPillVisible: false,
    bannerText: '',
    currentFloorAttr: '',
    totalFloorsAttr: '',
    sealedFloorsAttr: '',
    finalFloorAttr: '',
    descentOpenAttr: '',
    extractionOpenAttr: '',
  };

  function applyFloorDescent(fd: FloorDescentHudState | undefined, forceHide: boolean): void {
    if (!fd || forceHide) {
      if (!lastFloorMemo.visible) return;
      setHidden(floorDescentEl, true);
      setHidden(descentPillEl, true);
      setHidden(extractionPillEl, true);
      setHidden(floorBannerEl, true);
      toggleClass(floorDescentEl, 'is-final-floor', false);
      setAttr(el, 'data-has-floor-descent', 'false');
      lastFloorMemo = {
        ...lastFloorMemo,
        visible: false,
        isFinalFloor: false,
        descentPillVisible: false,
        extractionPillVisible: false,
      };
      return;
    }

    const totalFloors = Math.max(1, sanitizeCount(fd.totalFloors));
    const currentFloor = Math.max(1, Math.min(totalFloors, sanitizeCount(fd.currentFloor)));
    const sealedFloorsCount = sanitizeCount(fd.sealedFloorsCount);
    const isFinalFloor = Boolean(fd.isFinalFloor);
    const descentGateOpen = Boolean(fd.descentGateOpen);
    const extractionGateOpen = Boolean(fd.extractionGateOpen);
    const descentPillVisible = descentGateOpen && !isFinalFloor;
    const extractionPillVisible = extractionGateOpen;
    const floorText = isFinalFloor
      ? `FINAL FLOOR ${currentFloor}/${totalFloors} — BOSS DECK`
      : `FLOOR ${currentFloor}/${totalFloors}`;
    const bannerText = typeof fd.statusBanner === 'string' ? fd.statusBanner.trim() : '';
    const currentFloorAttr = String(currentFloor);
    const totalFloorsAttr = String(totalFloors);
    const sealedFloorsAttr = String(sealedFloorsCount);
    const finalFloorAttr = isFinalFloor ? 'true' : 'false';
    const descentOpenAttr = descentGateOpen ? 'true' : 'false';
    const extractionOpenAttr = extractionGateOpen ? 'true' : 'false';

    if (!lastFloorMemo.visible) {
      setHidden(floorDescentEl, false);
      setAttr(el, 'data-has-floor-descent', 'true');
    }
    if (lastFloorMemo.floorText !== floorText) {
      setText(floorBadgeEl, floorText);
    }
    if (lastFloorMemo.isFinalFloor !== isFinalFloor) {
      toggleClass(floorDescentEl, 'is-final-floor', isFinalFloor);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.descentPillVisible !== descentPillVisible) {
      setHidden(descentPillEl, !descentPillVisible);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.extractionPillVisible !== extractionPillVisible) {
      setHidden(extractionPillEl, !extractionPillVisible);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.bannerText !== bannerText) {
      setHidden(floorBannerEl, bannerText.length === 0);
      setText(floorBannerEl, bannerText);
    }
    if (lastFloorMemo.currentFloorAttr !== currentFloorAttr) {
      setAttr(floorDescentEl, 'data-floor', currentFloorAttr);
    }
    if (lastFloorMemo.totalFloorsAttr !== totalFloorsAttr) {
      setAttr(floorDescentEl, 'data-total-floors', totalFloorsAttr);
    }
    if (lastFloorMemo.sealedFloorsAttr !== sealedFloorsAttr) {
      setAttr(floorDescentEl, 'data-sealed-floors', sealedFloorsAttr);
    }
    if (lastFloorMemo.finalFloorAttr !== finalFloorAttr) {
      setAttr(floorDescentEl, 'data-final-floor', finalFloorAttr);
    }
    if (lastFloorMemo.descentOpenAttr !== descentOpenAttr) {
      setAttr(floorDescentEl, 'data-descent-gate-open', descentOpenAttr);
    }
    if (lastFloorMemo.extractionOpenAttr !== extractionOpenAttr) {
      setAttr(floorDescentEl, 'data-extraction-gate-open', extractionOpenAttr);
    }

    lastFloorMemo = {
      visible: true,
      floorText,
      isFinalFloor,
      descentPillVisible,
      extractionPillVisible,
      bannerText,
      currentFloorAttr,
      totalFloorsAttr,
      sealedFloorsAttr,
      finalFloorAttr,
      descentOpenAttr,
      extractionOpenAttr,
    };
  }

  function setVisible(on: boolean): void {
    if (disposed) return;
    applyVisible(el, Boolean(on));
  }

  function update(snap: SectorClearanceHudInput | null | undefined): void {
    if (disposed) return;
    if (!snap) {
      applyFloorDescent(undefined, true);
      setAttr(el, 'data-yielded', 'false');
      setVisible(false);
      return;
    }

    const yieldedToBossHud = snap.bossState === 'boss_active';
    setAttr(el, 'data-boss-state', snap.bossState);
    setAttr(el, 'data-mode', snap.hudMode);
    setAttr(el, 'data-yielded', yieldedToBossHud ? 'true' : 'false');

    if (yieldedToBossHud) {
      applyFloorDescent(snap.floorDescent, true);
      setHidden(barGroupEl, true);
      setHidden(stragglerBadgeEl, true);
      setHidden(telegraphBannerEl, true);
      setHidden(exitBadgeEl, true);
      toggleClass(el, 'is-cleanup', false);
      toggleClass(el, 'is-telegraphing', false);
      toggleClass(el, 'is-exit-unlocked', false);
      setVisible(false);
      return;
    }

    setVisible(true);
    applyFloorDescent(snap.floorDescent, false);
    setHidden(barGroupEl, false);

    const pct = clampPct(snap.clearancePct);
    const remaining = sanitizeCount(snap.remainingHostiles);
    const label =
      typeof snap.clearanceLabel === 'string' && snap.clearanceLabel.trim().length > 0
        ? snap.clearanceLabel
        : `CLEARANCE ${Math.round(pct)}%`;

    setText(clearanceLabelEl, label);
    setText(remainingEl, `REMAINING: ${remaining}`);
    setStyle(fillEl, 'width', `${pct}%`);
    setAttr(trackEl, 'aria-valuenow', String(pct));
    setAttr(trackEl, 'data-percent', String(pct));

    const cleanupOn = Boolean(snap.stragglerPingsActive);
    setHidden(stragglerBadgeEl, !cleanupOn);
    setAttr(stragglerBadgeEl, 'data-straggler-count', String(snap.stragglerPings.length));
    toggleClass(el, 'is-cleanup', cleanupOn);

    const telegraphOn = snap.bossState === 'telegraphing';
    setHidden(telegraphBannerEl, !telegraphOn);
    toggleClass(el, 'is-telegraphing', telegraphOn);
    if (telegraphOn) {
      const steps = sanitizeCount(snap.bossSummonTelegraph);
      const seconds = (steps * SECTOR_CLEARANCE_STEP_SECONDS).toFixed(1);
      setText(telegraphTextEl, snap.telegraphAlert ?? BOSS_SUMMON_ALERT_TEXT);
      setText(telegraphCountdownEl, `${seconds}S`);
      setAttr(telegraphCountdownEl, 'data-steps', String(steps));
    }

    const exitUnlockedOn = Boolean(snap.exitGateUnlocked);
    setHidden(exitBadgeEl, !exitUnlockedOn);
    toggleClass(el, 'is-exit-unlocked', exitUnlockedOn);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    detachNode(el);
    cleanupScopedStyleIfUnused(injectedStyle, root);
  }

  return { el, update, setVisible, dispose };
}

interface NormalizedZone {
  readonly id: string;
  readonly label: string;
  readonly status: Sector1ZoneStatus;
  readonly bossDefeated: boolean;
}

function defaultZoneLabel(zoneId: string): string {
  if (zoneId in SECTOR_1_ZONE_LABELS) {
    return SECTOR_1_ZONE_LABELS[zoneId as Sector1ZoneId];
  }
  return zoneId.replaceAll('_', ' ').toUpperCase();
}

function badgeLabelForStatus(status: Sector1ZoneStatus): string {
  if (status === 'cleared') return 'CLEARED';
  if (status === 'in_progress') return 'IN PROGRESS';
  return 'UNCLEARED';
}

function normalizeZoneStatus(raw: unknown): Sector1ZoneStatus {
  if (raw === 'cleared' || raw === 'in_progress' || raw === 'uncleared') return raw;
  return 'uncleared';
}

function normalizeOverview(overview: Sector1OverviewSnapshot): {
  readonly zones: readonly NormalizedZone[];
  readonly clearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly string[];
  readonly unlocked: boolean;
  readonly gateState: Outpost2GateState | undefined;
  readonly blockPrompt: string | null;
} {
  const byId = new Map<string, Sector1OverviewZoneEntry>();
  for (const entry of overview.zones ?? []) {
    const id = entry.id ?? entry.zoneId;
    if (typeof id === 'string' && id.length > 0) {
      byId.set(id, entry);
    }
  }

  const orderedIds: string[] = [...SECTOR_1_ZONE_IDS];
  for (const extraId of byId.keys()) {
    if (!orderedIds.includes(extraId)) orderedIds.push(extraId);
  }

  const zones: NormalizedZone[] = orderedIds.map((id) => {
    const raw = byId.get(id);
    const label =
      typeof raw?.label === 'string' && raw.label.trim().length > 0 ? raw.label.trim() : defaultZoneLabel(id);
    const status = normalizeZoneStatus(raw?.status);
    const bossDefeated = Boolean(raw?.bossDefeated ?? raw?.localBossDefeated);
    return { id, label, status, bossDefeated };
  });

  const totalCount =
    typeof overview.totalCount === 'number' && Number.isFinite(overview.totalCount)
      ? Math.max(1, Math.floor(overview.totalCount))
      : zones.length;

  const computedCleared = zones.filter((z) => z.status === 'cleared').length;
  const clearedCount =
    typeof overview.clearedCount === 'number' && Number.isFinite(overview.clearedCount)
      ? Math.max(0, Math.min(totalCount, Math.floor(overview.clearedCount)))
      : computedCleared;

  const remainingZoneIds =
    Array.isArray(overview.remainingZoneIds) && overview.remainingZoneIds.length >= 0
      ? [...overview.remainingZoneIds]
      : zones.filter((z) => z.status !== 'cleared').map((z) => z.id);

  const gateState: Outpost2GateState | undefined =
    overview.outpost2GateState === 'locked_zones' ||
    overview.outpost2GateState === 'awaiting_exit_lore' ||
    overview.outpost2GateState === 'authorized_open'
      ? overview.outpost2GateState
      : undefined;

  const blockPrompt =
    typeof overview.outpost2BlockPrompt === 'string' && overview.outpost2BlockPrompt.trim().length > 0
      ? overview.outpost2BlockPrompt.trim()
      : null;

  const unlocked =
    gateState === 'authorized_open'
      ? true
      : gateState === 'locked_zones' || gateState === 'awaiting_exit_lore'
        ? false
        : typeof overview.canAccessOutpost2 === 'boolean'
          ? overview.canAccessOutpost2
          : typeof overview.outpost2Unlocked === 'boolean'
            ? overview.outpost2Unlocked
            : remainingZoneIds.length === 0 && clearedCount >= totalCount;

  return { zones, clearedCount, totalCount, remainingZoneIds, unlocked, gateState, blockPrompt };
}

/**
 * Creates the Swiss-brutalist Sector 1 Zone Overview Checklist HUD widget and attaches it to `root`.
 * Displays `SECTOR 01: X / 3 ZONES CLEARED`, per-zone clearance badges, and Outpost II unlock gating.
 */
export function createSector1OverviewChecklist(root?: HTMLElement | null): Sector1OverviewChecklist {
  const injectedStyle = mountScopedStyle(root);

  const summaryEl = h('span', {
    class: 's1o-summary',
    'data-testid': 'sector1-overview-summary',
    text: `SECTOR 01: 0 / ${SECTOR_1_ZONE_IDS.length} ZONES CLEARED`,
  });

  const rowRefs = new Map<
    string,
    {
      readonly row: HTMLElement;
      readonly name: HTMLElement;
      readonly badge: HTMLElement;
    }
  >();

  const zoneListEl = h('div', {
    class: 's1o-zone-list',
    'data-testid': 'sector1-overview-zone-list',
  });

  function ensureZoneRow(zoneId: string) {
    const existing = rowRefs.get(zoneId);
    if (existing) return existing;

    const name = h('span', {
      class: 's1o-zone-name',
      'data-testid': `sector1-zone-name-${zoneId}`,
      text: defaultZoneLabel(zoneId),
    });
    const badge = h('span', {
      class: 's1o-zone-badge',
      'data-testid': `sector1-zone-badge-${zoneId}`,
      text: 'UNCLEARED',
    });
    const row = h(
      'div',
      {
        class: 's1o-zone-row is-uncleared',
        'data-testid': `sector1-zone-row-${zoneId}`,
        'data-zone-id': zoneId,
        'data-status': 'uncleared',
        'data-boss-defeated': 'false',
      },
      name,
      badge,
    );
    zoneListEl.append(row);
    const ref = { row, name, badge };
    rowRefs.set(zoneId, ref);
    return ref;
  }

  for (const zoneId of SECTOR_1_ZONE_IDS) {
    ensureZoneRow(zoneId);
  }

  const outpostStatusEl = h('span', {
    class: 's1o-outpost-status',
    'data-testid': 'sector1-outpost2-status',
    text: 'OUTPOST II: LOCKED',
  });
  const outpostRemainingEl = h('span', {
    class: 's1o-outpost-remaining',
    'data-testid': 'sector1-outpost2-remaining',
    text: '',
  });
  const outpostGateEl = h(
    'div',
    {
      class: 's1o-outpost-gate',
      'data-testid': 'sector1-outpost2-badge',
      'data-locked': 'true',
      'data-gate-state': 'locked_zones',
    },
    outpostStatusEl,
    outpostRemainingEl,
  );

  const el = h(
    'div',
    {
      class: 'sector1-overview',
      'data-testid': 'sector1-overview',
      'data-visible': 'false',
      role: 'region',
      'aria-label': 'Sector 01 zone clearance overview',
      'aria-hidden': 'true',
      hidden: true,
    },
    h(
      'div',
      { class: 's1o-header' },
      h('span', { class: 's1o-kicker', text: 'ZONE CLEARANCE CHECKLIST' }),
      summaryEl,
    ),
    zoneListEl,
    outpostGateEl,
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;

  function setVisible(on: boolean): void {
    if (disposed) return;
    applyVisible(el, Boolean(on));
  }

  function update(overview: Sector1OverviewSnapshot | null | undefined): void {
    if (disposed) return;
    if (!overview) {
      setVisible(false);
      return;
    }

    setVisible(true);
    const normalized = normalizeOverview(overview);
    setText(summaryEl, `SECTOR 01: ${normalized.clearedCount} / ${normalized.totalCount} ZONES CLEARED`);

    const labelById = new Map<string, string>();
    for (const zone of normalized.zones) {
      labelById.set(zone.id, zone.label);
      const ref = ensureZoneRow(zone.id);
      setText(ref.name, zone.label);
      setText(ref.badge, badgeLabelForStatus(zone.status));
      setAttr(ref.row, 'data-status', zone.status);
      setAttr(ref.row, 'data-boss-defeated', zone.bossDefeated ? 'true' : 'false');
      toggleClass(ref.row, 'is-cleared', zone.status === 'cleared');
      toggleClass(ref.row, 'is-in-progress', zone.status === 'in_progress');
      toggleClass(ref.row, 'is-uncleared', zone.status === 'uncleared');
    }

    const isAwaitingExitLore = normalized.gateState === 'awaiting_exit_lore';
    const isAuthorizedOpen = normalized.gateState === 'authorized_open';

    toggleClass(outpostGateEl, 'is-unlocked', normalized.unlocked);
    toggleClass(outpostGateEl, 'is-awaiting-exit-lore', isAwaitingExitLore);
    setAttr(outpostGateEl, 'data-locked', normalized.unlocked ? 'false' : 'true');
    setAttr(
      outpostGateEl,
      'data-gate-state',
      normalized.gateState ?? (normalized.unlocked ? 'authorized_open' : 'locked_zones'),
    );
    setAttr(outpostGateEl, 'title', normalized.blockPrompt);

    if (isAwaitingExitLore) {
      setText(outpostStatusEl, 'OUTPOST II: AWAITING KROLL TRANSIT AUTHORIZATION [!]');
      setText(
        outpostRemainingEl,
        normalized.blockPrompt ?? 'ALL ZONES CLEARED — SPEAK WITH VESPER KROLL TO AUTHORIZE TRANSIT',
      );
    } else if (normalized.unlocked) {
      setText(
        outpostStatusEl,
        isAuthorizedOpen ? 'OUTPOST II: TRANSIT AUTHORIZED — READY' : 'OUTPOST II: UNLOCKED',
      );
      setText(outpostRemainingEl, 'ALL ZONES CLEARED — TRANSIT AUTHORIZED');
    } else {
      const remainingDisplay = normalized.remainingZoneIds.map(
        (id) => `${labelById.get(id) ?? defaultZoneLabel(id)} (${id})`,
      );
      setText(outpostStatusEl, 'OUTPOST II: LOCKED');
      setText(
        outpostRemainingEl,
        remainingDisplay.length > 0
          ? `REMAINING: ${remainingDisplay.join(', ')}`
          : (normalized.blockPrompt ?? 'REMAINING: CLEAR ALL ZONES TO UNLOCK'),
      );
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    detachNode(el);
    cleanupScopedStyleIfUnused(injectedStyle, root);
  }

  return { el, update, setVisible, dispose };
}
