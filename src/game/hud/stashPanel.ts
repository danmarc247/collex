/**
 * Read-only Swiss-brutalist Stash Locker, Loadout Presets & Quick-Prep HUD Panel
 * (`src/game/hud/stashPanel.ts`).
 *
 * Renders the Outpost-04 persistent 3-tab × 40-slot stash locker, 3 quick-swap loadout
 * preset rows, and 1-click quick-prep / bulk-scrap service bar from pure view-model
 * data without mutating ECS or simulation state. All interactions emit callbacks.
 */
import { LOADOUT_PRESET_COUNT, type LoadoutPreset } from '../../sim/economy/loadouts';
import {
  type BulkScrapResult,
  type QuickPrepSummary,
  STASH_SLOTS_PER_TAB,
  STASH_TABS,
  type StashItem,
  type StashState,
} from '../../sim/economy/stash';
import { INVENTORY_CAPACITY, TIER_COLORS, TIER_NAMES } from '../../sim/items';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, toggleClass, trapTab } from './dom';
import { cssColor } from './icons';

export type StashData = StashState;

export type BulkScrapPreview =
  | BulkScrapResult
  | {
      readonly scripTally?: number;
      readonly scripPreview?: number;
      readonly scrappedCount?: number;
      readonly scrappedIds?: readonly number[];
      readonly scrappedItems?: readonly StashItem[];
      readonly skippedLockedIds?: readonly number[];
      readonly lockedProtectedCount?: number;
    };

export interface StashPanelViewModel {
  readonly stash: StashData;
  /** Items in the player's bag, each can be stored in the open tab. */
  readonly bag?: readonly StashItem[];
  readonly presets: readonly (LoadoutPreset | null)[];
  readonly quickPrep: QuickPrepSummary;
  readonly bulkScrap?: BulkScrapPreview | null;
  readonly scrip?: number;
  readonly statusMessage?: string | null;
}

export interface StashPanelCallbacks {
  readonly onSelectTab?: (tab: number) => void;
  readonly onDeposit?: (itemId: number) => void;
  readonly onWithdraw?: (tab: number, slot: number) => void;
  readonly onSaveLoadout?: (slot: number) => void;
  readonly onApplyLoadout?: (slot: number) => void;
  readonly onQuickPrep?: () => void;
  readonly onBulkScrap?: () => void;
  readonly onClose?: () => void;
}

export interface StashPanel {
  readonly el: HTMLElement;
  update(viewModel: StashPanelViewModel): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  dispose(): void;
}

const BULK_SCRAP_LABEL = 'BULK-SCRAP T1 JUNK';
const STASH_PANEL_STYLE_TESTID = 'stash-panel-style';

const STASH_PANEL_CSS = `
.stash-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 32;
  width: min(1040px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  overflow-y: auto;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #4a4e58;
  border-top: 2px solid #18e0d0;
  border-radius: 0;
  pointer-events: auto;
  user-select: none;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.stash-panel[hidden] {
  display: none !important;
}
.stash-panel *,
.stash-panel *::before,
.stash-panel *::after {
  box-sizing: border-box;
  border-radius: 0;
}
.stash-panel :focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 2px;
}
.stash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid #3a3d45;
  flex-wrap: wrap;
}
.stash-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.stash-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #18e0d0;
}
.stash-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.stash-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.stash-scrip {
  padding: 6px 10px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #ffb347;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.stash-close-btn {
  min-height: 34px;
  padding: 6px 12px;
  border: 1px solid #666a75;
  background: #0a0a0c;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-close-btn:hover {
  border-color: #f5f5f7;
  background: #1c1c22;
}
.stash-status-line {
  padding: 6px 10px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #d6d8df;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
}
.stash-body {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr);
  gap: 14px;
}
@media (max-width: 860px) {
  .stash-body {
    grid-template-columns: 1fr;
  }
}
.stash-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.stash-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
}
.stash-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.stash-section-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.stash-section-meta {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #c2c4cc;
  font-variant-numeric: tabular-nums;
}
.stash-tabs {
  display: flex;
  gap: 6px;
}
.stash-tab-btn {
  flex: 1 1 0;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid #4a4e58;
  background: #000000;
  color: #d6d8df;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-tab-btn:hover {
  border-color: #18e0d0;
  color: #f5f5f7;
}
.stash-tab-btn.is-active {
  border-color: #f5f5f7;
  background: #f5f5f7;
  color: #000000;
}
.stash-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
@media (max-width: 640px) {
  .stash-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.stash-bag-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  max-height: 228px;
  overflow-y: auto;
}
.stash-bag-empty {
  margin: 0;
  font-size: 12px;
  color: #c2c4cc;
}
.stash-slot[hidden] {
  display: none;
}
.stash-slot {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: stretch;
  gap: 4px;
  min-height: 68px;
  padding: 0 7px 6px;
  border: 1px solid #3a3d45;
  background: #141418;
  color: #f5f5f7;
  text-align: left;
  cursor: pointer;
}
.stash-slot:hover:not([disabled]) {
  border-color: #18e0d0;
  background: #1b1d24;
}
.stash-slot.is-empty {
  border-color: #262830;
  background: #050507;
  color: #9a9da8;
  cursor: default;
}
.stash-slot-tier-bar {
  display: block;
  width: calc(100% + 14px);
  margin-left: -7px;
  height: 4px;
  background: #262830;
}
.stash-slot-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.stash-slot-index {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #b4b6be;
  font-variant-numeric: tabular-nums;
}
.stash-slot-tier-tag {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: #f5f5f7;
}
.stash-slot-name {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.25;
  color: #f5f5f7;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}
.stash-slot.is-empty .stash-slot-name {
  color: #9a9da8;
  font-weight: 500;
}
.stash-slot-lock {
  display: inline-block;
  align-self: flex-start;
  padding: 1px 5px;
  border: 1px solid #ffb347;
  background: #2b1d07;
  color: #ffd799;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.stash-loadouts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.loadout-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px;
  border: 1px solid #3a3d45;
  background: #000000;
  flex-wrap: wrap;
}
.loadout-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 140px;
}
.loadout-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #18e0d0;
}
.loadout-name {
  font-size: 13px;
  font-weight: 600;
  color: #f5f5f7;
}
.loadout-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #c2c4cc;
}
.loadout-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.stash-action-btn {
  min-height: 32px;
  padding: 6px 10px;
  border: 1px solid #555966;
  background: #141418;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-action-btn:hover:not([aria-disabled="true"]) {
  border-color: #18e0d0;
  background: #1e222b;
}
.stash-action-btn[aria-disabled="true"] {
  border-color: #3a3d45;
  background: #0a0a0c;
  color: #9a9da8;
  cursor: not-allowed;
}
.quick-prep-bar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 12px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
}
@media (max-width: 720px) {
  .quick-prep-bar {
    grid-template-columns: 1fr;
  }
}
.quick-prep-service {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px;
  border: 1px solid #3a3d45;
  background: #000000;
  flex-wrap: wrap;
}
.quick-prep-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.quick-prep-service-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.quick-prep-detail {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: #c2c4cc;
  font-variant-numeric: tabular-nums;
}
.quick-prep-btn,
.bulk-scrap-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid #18e0d0;
  background: #082422;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.quick-prep-btn:hover:not([aria-disabled="true"]),
.bulk-scrap-btn:hover:not([aria-disabled="true"]) {
  background: #0e3835;
}
.quick-prep-btn.is-unaffordable,
.quick-prep-btn[aria-disabled="true"] {
  border-color: #ff4d67;
  background: #2a070e;
  color: #ffd6dc;
  cursor: not-allowed;
}
.bulk-scrap-btn {
  border-color: #ffb347;
  background: #241806;
}
.bulk-scrap-btn:hover:not([aria-disabled="true"]) {
  background: #362409;
}
.bulk-scrap-btn[aria-disabled="true"] {
  border-color: #3a3d45;
  background: #0a0a0c;
  color: #9a9da8;
  cursor: not-allowed;
}
.bulk-scrap-btn.is-armed {
  border-color: #ff4d67;
  background: #2a070e;
}
.service-subtext {
  font-size: 12px;
  font-weight: 600;
  color: inherit;
}
`;

interface SlotRefs {
  readonly btn: HTMLButtonElement;
  readonly tierBar: HTMLElement;
  readonly tierTag: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly lockBadge: HTMLElement;
}

interface PresetRowRefs {
  readonly row: HTMLElement;
  readonly labelEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly summaryEl: HTMLElement;
  readonly saveBtn: HTMLButtonElement;
  readonly applyBtn: HTMLButtonElement;
}

function clampTab(tab: number): number {
  if (!Number.isInteger(tab) || tab < 0) return 0;
  if (tab >= STASH_TABS) return STASH_TABS - 1;
  return tab;
}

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
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${STASH_PANEL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', STASH_PANEL_STYLE_TESTID);
  styleEl.textContent = STASH_PANEL_CSS;
  host.append(styleEl);
  return styleEl;
}

function countEquippedSlots(preset: LoadoutPreset): number {
  let count = 0;
  for (const val of Object.values(preset.equipped)) {
    if (val !== null) count++;
  }
  return count;
}

function countSkillBindings(preset: LoadoutPreset): number {
  let count = 0;
  for (const skill of preset.skills) {
    if (typeof skill === 'string' && skill.trim().length > 0) count++;
  }
  return count;
}

function resolveBulkScrapMetrics(preview: BulkScrapPreview | null | undefined): {
  scripPreview: number;
  scrapCount: number;
  lockedCount: number;
} {
  if (!preview) {
    return { scripPreview: 0, scrapCount: 0, lockedCount: 0 };
  }
  const rawScrip =
    'scripTally' in preview && typeof preview.scripTally === 'number'
      ? preview.scripTally
      : 'scripPreview' in preview && typeof preview.scripPreview === 'number'
        ? preview.scripPreview
        : 0;
  const scripPreview = Number.isFinite(rawScrip) && rawScrip > 0 ? Math.round(rawScrip) : 0;

  const scrapCount = Array.isArray(preview.scrappedIds)
    ? preview.scrappedIds.length
    : Array.isArray(preview.scrappedItems)
      ? preview.scrappedItems.length
      : 'scrappedCount' in preview && typeof preview.scrappedCount === 'number'
        ? Math.max(0, Math.floor(preview.scrappedCount))
        : 0;

  const lockedCount = Array.isArray(preview.skippedLockedIds)
    ? preview.skippedLockedIds.length
    : 'lockedProtectedCount' in preview && typeof preview.lockedProtectedCount === 'number'
      ? Math.max(0, Math.floor(preview.lockedProtectedCount))
      : 0;

  return { scripPreview, scrapCount, lockedCount };
}

/** One item button. `prefix` starts its test ids: `stash-slot-0`, `bag-slot-0`. */
function createSlot(prefix: 'stash' | 'bag', index: number, onClick: () => void): SlotRefs {
  const tierBar = h('span', {
    class: 'stash-slot-tier-bar',
    'data-testid': `${prefix}-slot-tier-bar-${index}`,
    'aria-hidden': 'true',
  });
  const tierTag = h('span', {
    class: 'stash-slot-tier-tag',
    'data-testid': `${prefix}-slot-tier-${index}`,
    text: '',
  });
  const nameEl = h('span', {
    class: 'stash-slot-name',
    'data-testid': `${prefix}-slot-name-${index}`,
    text: 'EMPTY',
  });
  const lockBadge = h('span', {
    class: 'stash-slot-lock',
    'data-testid': `${prefix}-slot-lock-${index}`,
    hidden: true,
    text: 'LOCKED',
  });
  setHidden(lockBadge, true);
  const btn = h(
    'button',
    {
      type: 'button',
      class: 'stash-slot is-empty',
      'data-slot': String(index),
      'data-testid': `${prefix}-slot-${index}`,
      'aria-label': `Empty slot ${index + 1}`,
      disabled: true,
    },
    tierBar,
    h(
      'div',
      { class: 'stash-slot-top' },
      h('span', { class: 'stash-slot-index', text: String(index + 1).padStart(2, '0') }),
      tierTag,
    ),
    nameEl,
    lockBadge,
  );
  btn.addEventListener('click', onClick);
  return { btn, tierBar, tierTag, nameEl, lockBadge };
}

function renderSlot(refs: SlotRefs, item: StashItem | null, label: string): void {
  const locked = item?.locked === true;
  toggleClass(refs.btn, 'is-empty', !item);
  toggleClass(refs.btn, 'is-locked', locked);
  setAttr(refs.btn, 'disabled', item ? null : '');
  setAttr(refs.btn, 'data-empty', item ? 'false' : 'true');
  setAttr(refs.btn, 'data-tier', item ? String(item.tier) : null);
  setAttr(refs.btn, 'data-locked', locked ? 'true' : 'false');
  setAttr(refs.btn, 'aria-label', label);
  setStyle(refs.tierBar, 'background', item ? cssColor(TIER_COLORS[item.tier]) : '#262830');
  setText(refs.tierTag, item ? `T${item.tier}` : '');
  setText(refs.nameEl, item ? item.name : 'EMPTY');
  setHidden(refs.lockBadge, !locked);
}

const describeItem = (item: StashItem): string =>
  `${item.name} (${TIER_NAMES[item.tier]}${item.locked === true ? ', Locked' : ''})`;

/** After a move the used button is gone; hands the focus to the nearest item button left in its list. */
function refocusSlot(refs: readonly SlotRefs[], focused: number): void {
  if (focused < 0 || refs[focused]?.btn.getAttribute('data-empty') === 'false') return;
  const open = refs
    .map((r, i) => (r.btn.getAttribute('data-empty') === 'false' ? i : -1))
    .filter((i) => i >= 0);
  const next = open.filter((i) => i < focused).pop() ?? open[0];
  if (next !== undefined) refs[next]?.btn.focus({ preventScroll: true });
}

const focusedSlot = (refs: readonly SlotRefs[]): number =>
  typeof document === 'undefined' ? -1 : refs.findIndex((r) => r.btn === document.activeElement);

/**
 * Creates the Outpost-04 Stash Locker, Loadout Presets & Quick-Prep modal panel.
 */
export function createStashPanel(callbacks: StashPanelCallbacks = {}, root?: HTMLElement | null): StashPanel {
  const injectedStyle = mountScopedStyle(root);

  let visible = false;
  let disposed = false;
  let activeTab = 0;
  let lastViewModel: StashPanelViewModel | null = null;
  let quickPrepAffordable = false;
  let bulkScrapCount = 0;
  let bulkScrapArmed = false;
  const hasPresetSlot: boolean[] = Array.from({ length: LOADOUT_PRESET_COUNT }, () => false);
  const currentTabItems: (StashItem | null)[] = Array.from({ length: STASH_SLOTS_PER_TAB }, () => null);

  // Header
  const scripEl = h('span', {
    class: 'stash-scrip',
    'data-testid': 'stash-scrip',
    text: 'SCRIP: 0',
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'stash-close-btn',
    'data-testid': 'stash-close-btn',
    'aria-label': 'Close Stash Locker',
    text: 'CLOSE [ESC]',
  });
  closeBtn.addEventListener('click', () => {
    if (disposed) return;
    callbacks.onClose?.();
  });

  const titleEl = h('h2', {
    class: 'stash-title',
    id: 'stash-panel-title',
    'data-testid': 'stash-panel-title',
    text: 'STASH LOCKER & CALIBRATION BENCH',
  });
  const header = h(
    'header',
    { class: 'stash-header' },
    h(
      'div',
      { class: 'stash-title-group' },
      h('span', { class: 'stash-kicker', text: 'OUTPOST-04 // SUPPLY & RIG SERVICES' }),
      titleEl,
    ),
    h('div', { class: 'stash-header-right' }, scripEl, closeBtn),
  );

  const statusLineEl = h('div', {
    class: 'stash-status-line',
    'data-testid': 'stash-status-line',
    'aria-live': 'polite',
    hidden: true,
  });
  setHidden(statusLineEl, true);

  // 1. Stash Tabs + 40-slot Grid
  const tabButtons: HTMLButtonElement[] = [];
  for (let i = 0; i < STASH_TABS; i++) {
    const tabBtn = h('button', {
      type: 'button',
      id: `stash-tabbtn-${i}`,
      class: 'stash-tab-btn',
      role: 'tab',
      'aria-selected': i === 0 ? 'true' : 'false',
      'aria-controls': 'stash-grid',
      'data-tab': String(i),
      'data-testid': `stash-tab-${i}`,
      text: `TAB ${i + 1}`,
    });
    tabBtn.addEventListener('click', () => {
      if (disposed) return;
      activeTab = i;
      syncTabButtons();
      renderStashGrid(lastViewModel?.stash ?? null);
      renderBag(lastViewModel?.bag ?? []);
      callbacks.onSelectTab?.(i);
    });
    tabBtn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const next = (i + delta + STASH_TABS) % STASH_TABS;
      activeTab = next;
      syncTabButtons();
      renderStashGrid(lastViewModel?.stash ?? null);
      renderBag(lastViewModel?.bag ?? []);
      callbacks.onSelectTab?.(next);
      if (typeof tabButtons[next]?.focus === 'function') {
        tabButtons[next].focus({ preventScroll: true });
      }
    });
    tabButtons.push(tabBtn);
  }

  const tablistEl = h(
    'div',
    {
      class: 'stash-tabs',
      role: 'tablist',
      'aria-label': 'Stash Locker Tabs',
      'data-testid': 'stash-tabs',
    },
    ...tabButtons,
  );

  const occupancyMetaEl = h('span', {
    class: 'stash-section-meta',
    'data-testid': 'stash-occupancy',
    text: `0 / ${STASH_SLOTS_PER_TAB} SLOTS`,
  });

  const slotRefs = Array.from({ length: STASH_SLOTS_PER_TAB }, (_, i) =>
    createSlot('stash', i, () => {
      if (disposed || !currentTabItems[i]) return;
      callbacks.onWithdraw?.(activeTab, i);
    }),
  );

  const gridEl = h(
    'div',
    {
      id: 'stash-grid',
      class: 'stash-grid',
      role: 'tabpanel',
      'aria-labelledby': 'stash-tabbtn-0',
      'data-testid': 'stash-grid',
    },
    ...slotRefs.map((s) => s.btn),
  );

  const stashSection = h(
    'section',
    { class: 'stash-section', 'aria-label': 'Persistent Stash Locker' },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'PERSISTENT STASH LOCKER' }),
      occupancyMetaEl,
    ),
    tablistEl,
    gridEl,
  );

  const bagSlotRefs = Array.from({ length: INVENTORY_CAPACITY }, (_, i) =>
    createSlot('bag', i, () => {
      const item = lastViewModel?.bag?.[i];
      if (disposed || !item) return;
      callbacks.onDeposit?.(item.id);
    }),
  );
  const bagMetaEl = h('span', {
    class: 'stash-section-meta',
    'data-testid': 'stash-bag-count',
    text: `0 / ${INVENTORY_CAPACITY} ITEMS`,
  });
  const bagEmptyEl = h('p', {
    class: 'stash-bag-empty',
    'data-testid': 'stash-bag-empty',
    text: 'YOUR BAG IS EMPTY.',
  });
  const bagSection = h(
    'section',
    {
      class: 'stash-section',
      'data-testid': 'stash-bag',
      'aria-label': 'Your bag, choose an item to store it',
    },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'YOUR BAG' }),
      bagMetaEl,
    ),
    bagEmptyEl,
    h('div', { class: 'stash-bag-grid', 'data-testid': 'stash-bag-grid' }, ...bagSlotRefs.map((r) => r.btn)),
  );

  // 2. Loadout Preset Rows (PRESET 1..3)
  const presetRows: PresetRowRefs[] = [];
  for (let i = 0; i < LOADOUT_PRESET_COUNT; i++) {
    const labelEl = h('span', {
      class: 'loadout-label',
      'data-testid': `loadout-label-${i}`,
      text: `PRESET ${i + 1}`,
    });
    const nameEl = h('span', {
      class: 'loadout-name',
      'data-testid': `loadout-name-${i}`,
      text: 'EMPTY SLOT',
    });
    const summaryEl = h('span', {
      class: 'loadout-summary',
      'data-testid': `loadout-summary-${i}`,
      text: '0 GEAR · 0 SKILLS',
    });
    const saveBtn = h('button', {
      type: 'button',
      class: 'stash-action-btn',
      'data-testid': `loadout-save-${i}`,
      'aria-label': `Save current rig to Preset ${i + 1}`,
      text: 'SAVE',
    });
    saveBtn.addEventListener('click', () => {
      if (disposed) return;
      callbacks.onSaveLoadout?.(i);
    });

    const applyBtn = h('button', {
      type: 'button',
      class: 'stash-action-btn',
      'data-testid': `loadout-apply-${i}`,
      'aria-label': `Apply Preset ${i + 1}`,
      'aria-disabled': 'true',
      text: 'APPLY',
    });
    applyBtn.addEventListener('click', () => {
      if (disposed || !hasPresetSlot[i]) return;
      callbacks.onApplyLoadout?.(i);
    });

    const row = h(
      'div',
      {
        class: 'loadout-row',
        'data-testid': `loadout-row-${i}`,
        'data-preset-slot': String(i),
      },
      h('div', { class: 'loadout-info' }, labelEl, nameEl, summaryEl),
      h('div', { class: 'loadout-actions' }, saveBtn, applyBtn),
    );
    presetRows.push({ row, labelEl, nameEl, summaryEl, saveBtn, applyBtn });
  }

  const loadoutSection = h(
    'section',
    {
      class: 'stash-section',
      'data-testid': 'loadout-presets',
      role: 'group',
      'aria-label': 'Loadout Presets',
    },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'LOADOUT PRESETS' }),
      h('span', { class: 'stash-section-meta', text: 'GEAR + SKILLS 1-4' }),
    ),
    h('div', { class: 'stash-loadouts' }, ...presetRows.map((r) => r.row)),
  );

  // 3. Quick-Prep Service Bar
  const quickPrepDetailEl = h('span', {
    class: 'quick-prep-detail',
    'data-testid': 'quick-prep-detail',
    text: 'STIMS +0 · AILMENTS 0',
  });
  const quickPrepCostEl = h('span', {
    class: 'service-subtext',
    'data-testid': 'quick-prep-cost',
    text: 'COST: 0 SCRIP',
  });
  const quickPrepBtn = h(
    'button',
    {
      type: 'button',
      class: 'quick-prep-btn is-unaffordable',
      'data-testid': 'quick-prep-btn',
      'aria-disabled': 'true',
      'data-affordable': 'false',
    },
    h('span', { text: 'REFILL & CLEANSE' }),
    quickPrepCostEl,
  );
  quickPrepBtn.addEventListener('click', () => {
    if (disposed || !quickPrepAffordable) return;
    callbacks.onQuickPrep?.();
  });

  const bulkScrapLockedEl = h('span', {
    class: 'quick-prep-detail',
    'data-testid': 'bulk-scrap-locked',
    text: '0 LOCKED PROTECTED',
  });
  const bulkScrapPreviewEl = h('span', {
    class: 'service-subtext',
    'data-testid': 'bulk-scrap-preview',
    text: '+0 SCRIP (0 ITEMS)',
  });
  const bulkScrapLabelEl = h('span', { 'data-testid': 'bulk-scrap-label', text: BULK_SCRAP_LABEL });
  const bulkScrapBtn = h(
    'button',
    {
      type: 'button',
      class: 'bulk-scrap-btn',
      'data-testid': 'bulk-scrap-btn',
    },
    bulkScrapLabelEl,
    bulkScrapPreviewEl,
  );
  // Scrapped items are gone for good, so the first press asks and the second one does it.
  function armBulkScrap(on: boolean): void {
    bulkScrapArmed = on;
    toggleClass(bulkScrapBtn, 'is-armed', on);
    setText(bulkScrapLabelEl, on ? 'PRESS AGAIN TO SCRAP' : BULK_SCRAP_LABEL);
  }
  bulkScrapBtn.addEventListener('click', () => {
    if (disposed || bulkScrapCount === 0) return;
    if (!bulkScrapArmed) {
      armBulkScrap(true);
      return;
    }
    armBulkScrap(false);
    callbacks.onBulkScrap?.();
  });
  bulkScrapBtn.addEventListener('blur', () => armBulkScrap(false));

  const quickPrepBar = h(
    'section',
    {
      class: 'quick-prep-bar',
      'data-testid': 'quick-prep-bar',
      role: 'group',
      'aria-label': 'Quick-Prep Services',
    },
    h(
      'div',
      { class: 'quick-prep-service' },
      h(
        'div',
        { class: 'quick-prep-meta' },
        h('span', { class: 'quick-prep-service-title', text: 'STIM & AILMENT SERVICE' }),
        quickPrepDetailEl,
      ),
      quickPrepBtn,
    ),
    h(
      'div',
      { class: 'quick-prep-service' },
      h(
        'div',
        { class: 'quick-prep-meta' },
        h('span', { class: 'quick-prep-service-title', text: 'SALVAGE COMPACTOR' }),
        bulkScrapLockedEl,
      ),
      bulkScrapBtn,
    ),
  );

  // Root Dialog Element
  const el = h(
    'section',
    {
      class: 'stash-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'stash-panel-title',
      'data-testid': 'stash-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    statusLineEl,
    h(
      'div',
      { class: 'stash-body' },
      stashSection,
      h('div', { class: 'stash-side' }, bagSection, loadoutSection),
    ),
    quickPrepBar,
  );

  setHidden(el, true);
  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  el.addEventListener('keydown', (e) => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      callbacks.onClose?.();
      return;
    }
    if (typeof el.querySelectorAll === 'function' && typeof el.closest === 'function') {
      trapTab(el, e);
    }
  });

  function syncTabButtons(): void {
    setAttr(gridEl, 'aria-labelledby', `stash-tabbtn-${activeTab}`);
    for (let i = 0; i < tabButtons.length; i++) {
      const btn = tabButtons[i];
      if (!btn) continue;
      const isSelected = i === activeTab;
      toggleClass(btn, 'is-active', isSelected);
      setAttr(btn, 'aria-selected', isSelected ? 'true' : 'false');
      setAttr(btn, 'data-active', isSelected ? 'true' : 'false');
    }
  }

  function renderStashGrid(stash: StashData | null): void {
    const slots = stash?.tabs[activeTab] ?? [];
    const focused = focusedSlot(slotRefs);
    let occupiedCount = 0;
    slotRefs.forEach((refs, i) => {
      const item = slots[i] ?? null;
      currentTabItems[i] = item;
      if (item) occupiedCount++;
      renderSlot(
        refs,
        item,
        item
          ? `Withdraw ${describeItem(item)} from Tab ${activeTab + 1} Slot ${i + 1}`
          : `Tab ${activeTab + 1} slot ${i + 1}: Empty`,
      );
    });
    refocusSlot(slotRefs, focused);
    setText(occupancyMetaEl, `${occupiedCount} / ${STASH_SLOTS_PER_TAB} SLOTS`);
  }

  function renderBag(bag: readonly StashItem[]): void {
    const focused = focusedSlot(bagSlotRefs);
    bagSlotRefs.forEach((refs, i) => {
      const item = bag[i] ?? null;
      renderSlot(refs, item, item ? `Store ${describeItem(item)} in Tab ${activeTab + 1}` : 'Empty');
      setHidden(refs.btn, !item);
    });
    refocusSlot(bagSlotRefs, focused);
    setHidden(bagEmptyEl, bag.length > 0);
    setText(bagMetaEl, `${bag.length} / ${INVENTORY_CAPACITY} ITEMS`);
  }

  function renderLoadouts(presets: readonly (LoadoutPreset | null)[]): void {
    for (let i = 0; i < LOADOUT_PRESET_COUNT; i++) {
      const refs = presetRows[i];
      if (!refs) continue;
      const preset = presets[i] ?? null;
      hasPresetSlot[i] = preset !== null;

      if (!preset) {
        setAttr(refs.row, 'data-empty', 'true');
        setText(refs.nameEl, 'EMPTY SLOT');
        setText(refs.summaryEl, '0 GEAR · 0 SKILLS');
        setAttr(refs.applyBtn, 'aria-disabled', 'true');
        continue;
      }

      const gearCount = countEquippedSlots(preset);
      const skillCount = countSkillBindings(preset);
      setAttr(refs.row, 'data-empty', 'false');
      setText(refs.nameEl, preset.name);
      setText(refs.summaryEl, `${gearCount} GEAR · ${skillCount} SKILLS`);
      setAttr(refs.applyBtn, 'aria-disabled', 'false');
    }
  }

  function renderServices(quickPrep: QuickPrepSummary, bulkScrap: BulkScrapPreview | null | undefined): void {
    quickPrepAffordable = Boolean(quickPrep.canAfford);
    const totalCost = Number.isFinite(quickPrep.totalCost) ? Math.max(0, Math.round(quickPrep.totalCost)) : 0;
    const stimsNeeded = Number.isFinite(quickPrep.stimsNeeded)
      ? Math.max(0, Math.floor(quickPrep.stimsNeeded))
      : 0;
    const ailmentCount = Array.isArray(quickPrep.activeAilments) ? quickPrep.activeAilments.length : 0;

    setText(
      quickPrepDetailEl,
      quickPrep.nothingToPrep
        ? 'STIMS FULL · 0 AILMENTS'
        : `STIMS +${stimsNeeded} · AILMENTS ${ailmentCount}`,
    );
    setText(quickPrepCostEl, `COST: ${totalCost} SCRIP`);
    setAttr(quickPrepBtn, 'aria-disabled', quickPrepAffordable ? 'false' : 'true');
    setAttr(quickPrepBtn, 'data-affordable', quickPrepAffordable ? 'true' : 'false');
    toggleClass(quickPrepBtn, 'is-unaffordable', !quickPrepAffordable);

    const { scripPreview, scrapCount, lockedCount } = resolveBulkScrapMetrics(bulkScrap);
    if (scrapCount !== bulkScrapCount) armBulkScrap(false);
    bulkScrapCount = scrapCount;
    setAttr(bulkScrapBtn, 'aria-disabled', scrapCount > 0 ? 'false' : 'true');
    setText(bulkScrapPreviewEl, `+${scripPreview} SCRIP (${scrapCount} ITEMS)`);
    setText(bulkScrapLockedEl, `${lockedCount} LOCKED PROTECTED`);
  }

  function setVisible(on: boolean): void {
    if (disposed) return;
    visible = Boolean(on);
    if (!visible) armBulkScrap(false);
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
    if (
      visible &&
      typeof document !== 'undefined' &&
      typeof el.querySelectorAll === 'function' &&
      typeof el.closest === 'function' &&
      typeof el.focus === 'function'
    ) {
      focusFirst(el);
    }
  }

  function update(viewModel: StashPanelViewModel): void {
    if (disposed) return;
    lastViewModel = viewModel;
    activeTab = clampTab(viewModel.stash.activeTab);

    const scrip =
      typeof viewModel.scrip === 'number' && Number.isFinite(viewModel.scrip)
        ? Math.max(0, Math.round(viewModel.scrip))
        : Math.max(0, Math.round(viewModel.quickPrep.currentScrip));
    setText(scripEl, `SCRIP: ${scrip}`);

    const msg = viewModel.statusMessage?.trim() ?? '';
    if (msg.length > 0) {
      setText(statusLineEl, msg);
      setHidden(statusLineEl, false);
    } else {
      setText(statusLineEl, '');
      setHidden(statusLineEl, true);
    }

    syncTabButtons();
    renderStashGrid(viewModel.stash);
    renderBag(viewModel.bag ?? []);
    renderLoadouts(viewModel.presets);
    renderServices(viewModel.quickPrep, viewModel.bulkScrap);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    visible = false;
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.stash-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${STASH_PANEL_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${STASH_PANEL_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  syncTabButtons();

  return {
    el,
    update,
    setVisible,
    isVisible: () => visible,
    dispose,
  };
}
