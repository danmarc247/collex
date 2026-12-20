/**
 * Dr. Maren Solis's Outpost-04 Calibration Bench Chassis Profile respec HUD panel
 * (`src/game/hud/stations/calibrationBench.ts`).
 *
 * Swiss-brutalist accessible modal (`role="dialog"`) displaying all 3 Chassis Profiles
 * (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`), their current-level bonuses,
 * Lv 16+ endgame keystone preview, reconfiguration cost badge (`FREE (<= LV 10)` up to
 * Unit Level 10, then `40 + (unitLevel - 10) * 15` Scrip above Level 10), disabled state
 * when Scrip is insufficient or the selected profile is already active, and an
 * `APPLY RECONFIGURATION` button that syncs `rosterStorage.ts` and invokes callbacks.
 */
import { STAT_KEYS, type StatKey, type Stats } from '../../../sim/items/types';
import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  computeChassisProfileModifiers,
  normalizeCharacterLevel,
  type ProfileTierStage,
} from '../../../sim/systems/chassisProfiles';
import { type RosterStorageLike, updateActiveSlotChassisProfile } from '../../contracts/rosterStorage';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, toggleClass, trapTab } from '../dom';
import { fmtNum, STAT_LABELS } from '../strings';

export const CALIBRATION_FREE_MAX_LEVEL = 10;
export const CALIBRATION_BASE_SCRIP_FEE = 40;
export const CALIBRATION_SCRIP_PER_LEVEL_ABOVE_10 = 15;
export const CALIBRATION_BENCH_STYLE_TESTID = 'calibration-bench-style';

export interface CalibrationRespecCost {
  readonly unitLevel: number;
  readonly scrip: number;
  readonly free: boolean;
  readonly badgeText: string;
}

export interface CalibrationBenchViewModel {
  readonly activeProfileId: ChassisProfileId;
  readonly unitLevel: number;
  readonly scrip: number;
  readonly selectedProfileId?: ChassisProfileId;
  readonly statusMessage?: string | null;
}

export interface CalibrationBenchApplyPayload {
  readonly previousProfileId: ChassisProfileId;
  readonly nextProfileId: ChassisProfileId;
  readonly unitLevel: number;
  readonly scripCost: number;
  readonly free: boolean;
}

export interface CalibrationBenchCallbacks {
  readonly onApplyReconfiguration?: (payload: CalibrationBenchApplyPayload) => void;
  readonly onSelectProfile?: (profileId: ChassisProfileId) => void;
  readonly onClose?: () => void;
}

export interface CalibrationBenchPanelOptions extends CalibrationBenchCallbacks {
  readonly root?: HTMLElement | null;
  readonly visible?: boolean;
  readonly storage?: RosterStorageLike | null;
  readonly initialState?: CalibrationBenchViewModel;
}

export interface CalibrationBenchPanel {
  readonly el: HTMLElement;
  update(viewModel: CalibrationBenchViewModel): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  getSelectedProfileId(): ChassisProfileId;
  dispose(): void;
}

const CALIBRATION_BENCH_CSS = `
.calibration-bench-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 40;
  width: min(980px, calc(100vw - 24px));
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
.calibration-bench-panel[hidden] {
  display: none !important;
}
.calibration-bench-panel *,
.calibration-bench-panel *::before,
.calibration-bench-panel *::after {
  box-sizing: border-box;
  border-radius: 0;
}
.calibration-bench-panel :focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 2px;
}
.cbp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 16px;
  background: #0a0a0c;
  border-bottom: 1px solid #3a3d45;
}
.cbp-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cbp-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #18e0d0;
}
.cbp-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #f5f5f7;
  line-height: 1.2;
}
.cbp-header-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cbp-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border: 1px solid #3a3d45;
  background: #121318;
  color: #d6d8df;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cbp-chip.is-scrip {
  border-color: #555966;
  color: #f5f5f7;
}
.cbp-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid #f5f5f7;
  background: #000000;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.cbp-close:hover {
  background: #f5f5f7;
  color: #000000;
}
.cbp-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  overflow-y: auto;
}
.cbp-briefing {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 12px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
}
.cbp-greeting {
  margin: 0;
  font-size: 13px;
  color: #d6d8df;
}
.cbp-cost-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border: 1px solid #18e0d0;
  background: #071918;
  color: #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cbp-cost-badge.is-paid {
  border-color: #ffb347;
  background: #2b1d07;
  color: #ffd799;
}
.cbp-cost-badge.is-insufficient {
  border-color: #ff4f64;
  background: #2d090f;
  color: #ffb3bd;
}
.cbp-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
@media (max-width: 860px) {
  .cbp-grid {
    grid-template-columns: 1fr;
  }
}
.cbp-card {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 10px;
  padding: 12px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  border-top: 3px solid #4a4e58;
  color: #f5f5f7;
  text-align: left;
  cursor: pointer;
}
.cbp-card:hover {
  border-color: #7c8294;
  background: #121318;
}
.cbp-card.is-selected {
  border-color: #18e0d0;
  background: #0d1619;
}
.cbp-card.is-active {
  box-shadow: inset 0 0 0 1px rgba(24, 224, 208, 0.35);
}
.cbp-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.cbp-card-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.cbp-card-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1px solid #4a4e58;
  background: #000000;
  color: #b4b6be;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.cbp-card.is-active .cbp-card-badge {
  border-color: #18e0d0;
  background: #18e0d0;
  color: #000000;
}
.cbp-card.is-selected:not(.is-active) .cbp-card-badge {
  border-color: #18e0d0;
  color: #18e0d0;
}
.cbp-tagline {
  margin: 0;
  font-size: 12px;
  color: #b4b6be;
  line-height: 1.4;
}
.cbp-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: #000000;
  border: 1px solid #2b2d34;
}
.cbp-block-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #18e0d0;
}
.cbp-stats-line {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #f5f5f7;
}
.cbp-perk-title {
  font-size: 12px;
  font-weight: 700;
  color: #f5f5f7;
}
.cbp-perk-desc {
  margin: 0;
  font-size: 12px;
  color: #c2c4cc;
  line-height: 1.35;
}
.cbp-keystone-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: #0d0e13;
  border: 1px solid #3a3d45;
  border-left: 3px solid #ffb347;
}
.cbp-keystone-block.is-unlocked {
  border-left-color: #18e0d0;
  background: #071616;
}
.cbp-keystone-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.cbp-keystone-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #ffd799;
}
.cbp-keystone-block.is-unlocked .cbp-keystone-kicker {
  color: #18e0d0;
}
.cbp-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: #0a0a0c;
  border-top: 1px solid #3a3d45;
}
.cbp-status {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #b4b6be;
}
.cbp-status.is-error {
  color: #ff8a9c;
}
.cbp-status.is-ok {
  color: #18e0d0;
}
.cbp-apply-btn {
  appearance: none;
  min-height: 36px;
  padding: 8px 16px;
  border: 1px solid #18e0d0;
  background: #071918;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.cbp-apply-btn:hover:not([disabled]) {
  background: #18e0d0;
  color: #000000;
}
.cbp-apply-btn[disabled],
.cbp-apply-btn[aria-disabled="true"] {
  border-color: #3a3d45;
  background: #0a0a0c;
  color: #8c8c94;
  cursor: not-allowed;
}
`;

/**
 * Computes the Dr. Maren Solis Calibration Bench reconfiguration cost.
 * Locked rule: FREE up to Unit Level 10, then `40 + (unitLevel - 10) * 15` Scrip above Level 10.
 */
export function computeCalibrationRespecCost(unitLevel: number): CalibrationRespecCost {
  const normalizedLevel = normalizeCharacterLevel(unitLevel);
  if (normalizedLevel <= CALIBRATION_FREE_MAX_LEVEL) {
    return {
      unitLevel: normalizedLevel,
      scrip: 0,
      free: true,
      badgeText: `FREE (<= LV ${CALIBRATION_FREE_MAX_LEVEL})`,
    };
  }
  const scrip =
    CALIBRATION_BASE_SCRIP_FEE +
    (normalizedLevel - CALIBRATION_FREE_MAX_LEVEL) * CALIBRATION_SCRIP_PER_LEVEL_ABOVE_10;
  return {
    unitLevel: normalizedLevel,
    scrip,
    free: false,
    badgeText: `${scrip} SCRIP`,
  };
}

function formatStatBonus(key: StatKey, value: number): string {
  const rawLabel = STAT_LABELS[key] ?? key;
  const isPct = rawLabel.endsWith(' %');
  const isMeters = rawLabel.endsWith(' (m)');
  const cleanLabel = rawLabel.replace(/ (%|\(m\))$/, '');
  const sign = value >= 0 ? '+' : '-';
  const mag = fmtNum(Math.abs(value));
  const unit = isPct ? '%' : isMeters ? 'm' : '';
  return `${sign}${mag}${unit} ${cleanLabel}`;
}

function formatStatsSummary(stats: Readonly<Stats>): string {
  const parts: string[] = [];
  for (const key of STAT_KEYS) {
    const val = stats[key];
    if (val !== undefined && Number.isFinite(val) && val !== 0) {
      parts.push(formatStatBonus(key, val));
    }
  }
  return parts.length > 0 ? parts.join(' · ') : 'No direct stat shift';
}

function tierLabelForStage(stage: ProfileTierStage): string {
  if (stage === 'endgame') return `ENDGAME TIER (LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+)`;
  if (stage === 'mid') {
    return `MID TIER (LV ${CHASSIS_MID_STAGE_LEVEL}-${CHASSIS_ENDGAME_STAGE_LEVEL - 1})`;
  }
  return `EARLY TIER (LV 1-${CHASSIS_MID_STAGE_LEVEL - 1})`;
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
  if (!host || typeof host.append !== 'function') return null;

  const existing =
    typeof host.querySelector === 'function'
      ? (host.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null;
  if (existing) return existing;

  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', CALIBRATION_BENCH_STYLE_TESTID);
  styleEl.textContent = CALIBRATION_BENCH_CSS;
  host.append(styleEl);
  return styleEl;
}

interface ProfileCardRefs {
  readonly profileId: ChassisProfileId;
  readonly cardBtn: HTMLButtonElement;
  readonly stateBadge: HTMLElement;
  readonly tierLabelEl: HTMLElement;
  readonly currentStatsEl: HTMLElement;
  readonly activePerkTitleEl: HTMLElement;
  readonly activePerkDescEl: HTMLElement;
  readonly keystoneBoxEl: HTMLElement;
  readonly keystoneKickerEl: HTMLElement;
  readonly keystoneNameEl: HTMLElement;
  readonly keystoneStatsEl: HTMLElement;
  readonly keystoneDescEl: HTMLElement;
}

/**
 * Creates Dr. Maren Solis's Outpost-04 Calibration Bench Chassis Profile respec modal panel.
 */
export function createCalibrationBenchPanel(
  options: CalibrationBenchPanelOptions = {},
  rootArg?: HTMLElement | null,
): CalibrationBenchPanel {
  const root = options.root ?? rootArg ?? null;
  const injectedStyle = mountScopedStyle(root);

  let disposed = false;
  let visible = false;
  let hasInitializedSelection = false;
  let selectedProfileId: ChassisProfileId =
    options.initialState?.selectedProfileId ??
    options.initialState?.activeProfileId ??
    CHASSIS_PROFILE_IDS[0];
  let currentState: CalibrationBenchViewModel = options.initialState ?? {
    activeProfileId: CHASSIS_PROFILE_IDS[0],
    unitLevel: 1,
    scrip: 0,
    statusMessage: null,
  };

  const unitLevelChip = h('span', {
    class: 'cbp-chip',
    'data-testid': 'calibration-unit-level',
    text: 'UNIT LV 1',
  });
  const scripChip = h('span', {
    class: 'cbp-chip is-scrip',
    'data-testid': 'calibration-scrip',
    text: 'SCRIP: 0',
  });
  const activeProfileChip = h('span', {
    class: 'cbp-chip',
    'data-testid': 'calibration-active-profile',
    text: `ACTIVE: ${CHASSIS_PROFILES[CHASSIS_PROFILE_IDS[0]].name}`,
  });

  const closeBtn = h('button', {
    type: 'button',
    class: 'cbp-close',
    'data-testid': 'calibration-close-btn',
    'aria-label': 'Close Calibration Bench',
    text: 'CLOSE [ESC]',
  });

  const header = h(
    'header',
    { class: 'cbp-header' },
    h(
      'div',
      { class: 'cbp-title-group' },
      h('span', { class: 'cbp-kicker', text: 'OUTPOST-04 // DR. MAREN SOLIS' }),
      h('h2', {
        class: 'cbp-title',
        id: 'calibration-bench-title',
        'data-testid': 'calibration-bench-title',
        text: 'CALIBRATION BENCH // CHASSIS PROFILES',
      }),
    ),
    h('div', { class: 'cbp-header-meta' }, activeProfileChip, unitLevelChip, scripChip, closeBtn),
  );

  const costBadgeEl = h('span', {
    class: 'cbp-cost-badge',
    'data-testid': 'calibration-cost-badge',
    'data-free': 'true',
    'data-cost-scrip': '0',
    text: 'FREE (<= LV 10)',
  });

  const briefingEl = h(
    'div',
    { class: 'cbp-briefing' },
    h('p', {
      class: 'cbp-greeting',
      'data-testid': 'calibration-greeting',
      text: 'Dr. Maren Solis: Select a Chassis Profile to recalibrate K-04. Equipped gear, cargo, and unit level remain intact.',
    }),
    costBadgeEl,
  );

  const profileCards: ProfileCardRefs[] = CHASSIS_PROFILE_IDS.map((profileId) => {
    const def = CHASSIS_PROFILES[profileId];

    const stateBadge = h('span', {
      class: 'cbp-card-badge',
      'data-testid': `calibration-profile-badge-${profileId}`,
      text: 'AVAILABLE',
    });
    const tierLabelEl = h('span', {
      class: 'cbp-block-label',
      'data-testid': `calibration-profile-tier-${profileId}`,
      text: 'EARLY TIER (LV 1-5)',
    });
    const currentStatsEl = h('div', {
      class: 'cbp-stats-line',
      'data-testid': `calibration-profile-stats-${profileId}`,
      text: formatStatsSummary(def.earlyBonus.stats),
    });
    const activePerkTitleEl = h('div', {
      class: 'cbp-perk-title',
      text: def.earlyBonus.label,
    });
    const activePerkDescEl = h('p', {
      class: 'cbp-perk-desc',
      text: def.earlyBonus.description,
    });

    const keystoneKickerEl = h('span', {
      class: 'cbp-keystone-kicker',
      text: `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE PREVIEW`,
    });
    const keystoneNameEl = h('div', {
      class: 'cbp-perk-title',
      text: def.endgameKeystone.name,
    });
    const keystoneStatsEl = h('div', {
      class: 'cbp-stats-line',
      text: formatStatsSummary(def.endgameKeystone.stats),
    });
    const keystoneDescEl = h('p', {
      class: 'cbp-perk-desc',
      text: def.endgameKeystone.description,
    });
    const keystoneBoxEl = h(
      'div',
      {
        class: 'cbp-keystone-block',
        'data-testid': `calibration-keystone-${profileId}`,
      },
      h('div', { class: 'cbp-keystone-head' }, keystoneKickerEl),
      keystoneNameEl,
      keystoneStatsEl,
      keystoneDescEl,
    );

    const cardBtn = h(
      'button',
      {
        type: 'button',
        class: 'cbp-card',
        'data-testid': `calibration-profile-${profileId}`,
        'data-profile-id': profileId,
        'data-active': 'false',
        'data-selected': 'false',
        'aria-pressed': 'false',
      },
      h('div', { class: 'cbp-card-head' }, h('span', { class: 'cbp-card-name', text: def.name }), stateBadge),
      h('p', { class: 'cbp-tagline', text: def.tagline }),
      h(
        'div',
        {
          class: 'cbp-block',
          'data-testid': `calibration-current-bonuses-${profileId}`,
        },
        tierLabelEl,
        currentStatsEl,
        activePerkTitleEl,
        activePerkDescEl,
      ),
      keystoneBoxEl,
    );
    setStyle(cardBtn, 'border-top-color', def.accentHex);

    return {
      profileId,
      cardBtn,
      stateBadge,
      tierLabelEl,
      currentStatsEl,
      activePerkTitleEl,
      activePerkDescEl,
      keystoneBoxEl,
      keystoneKickerEl,
      keystoneNameEl,
      keystoneStatsEl,
      keystoneDescEl,
    };
  });

  const gridEl = h(
    'div',
    {
      class: 'cbp-grid',
      role: 'group',
      'aria-label': 'Chassis Profiles',
      'data-testid': 'calibration-profile-list',
    },
    ...profileCards.map((c) => c.cardBtn),
  );

  const statusEl = h('span', {
    class: 'cbp-status',
    role: 'status',
    'data-testid': 'calibration-status',
    text: 'Select a target Chassis Profile to reconfigure.',
  });

  const applyBtn = h('button', {
    type: 'button',
    class: 'cbp-apply-btn',
    'data-testid': 'calibration-apply-btn',
    text: 'APPLY RECONFIGURATION',
  });

  const footer = h('footer', { class: 'cbp-footer' }, statusEl, applyBtn);
  const bodyEl = h('div', { class: 'cbp-body' }, briefingEl, gridEl);

  const el = h(
    'section',
    {
      class: 'calibration-bench-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'calibration-bench-title',
      'data-testid': 'calibration-bench-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    bodyEl,
    footer,
  );

  function computeApplyStatus(vm: CalibrationBenchViewModel): {
    cost: CalibrationRespecCost;
    sameProfile: boolean;
    affordable: boolean;
    disabled: boolean;
  } {
    const cost = computeCalibrationRespecCost(vm.unitLevel);
    const scrip = Math.max(0, Math.floor(Number.isFinite(vm.scrip) ? vm.scrip : 0));
    const sameProfile = selectedProfileId === vm.activeProfileId;
    const affordable = cost.free || scrip >= cost.scrip;
    const disabled = sameProfile || !affordable;
    return { cost, sameProfile, affordable, disabled };
  }

  function render(): void {
    if (disposed) return;

    const unitLevel = normalizeCharacterLevel(currentState.unitLevel);
    const scrip = Math.max(0, Math.floor(Number.isFinite(currentState.scrip) ? currentState.scrip : 0));
    const { cost, sameProfile, affordable, disabled } = computeApplyStatus(currentState);
    const activeDef = CHASSIS_PROFILES[currentState.activeProfileId];

    setText(activeProfileChip, `ACTIVE: ${activeDef.name}`);
    setText(unitLevelChip, `UNIT LV ${unitLevel}`);
    setText(scripChip, `SCRIP: ${scrip}`);

    setText(costBadgeEl, cost.badgeText);
    setAttr(costBadgeEl, 'data-free', cost.free ? 'true' : 'false');
    setAttr(costBadgeEl, 'data-cost-scrip', String(cost.scrip));
    toggleClass(costBadgeEl, 'is-paid', !cost.free && affordable);
    toggleClass(costBadgeEl, 'is-insufficient', !cost.free && !affordable);

    for (const card of profileCards) {
      const def = CHASSIS_PROFILES[card.profileId];
      const mods = computeChassisProfileModifiers(card.profileId, unitLevel);
      const isActive = card.profileId === currentState.activeProfileId;
      const isSelected = card.profileId === selectedProfileId;

      toggleClass(card.cardBtn, 'is-active', isActive);
      toggleClass(card.cardBtn, 'is-selected', isSelected);
      setAttr(card.cardBtn, 'data-active', isActive ? 'true' : 'false');
      setAttr(card.cardBtn, 'data-selected', isSelected ? 'true' : 'false');
      setAttr(card.cardBtn, 'aria-pressed', isSelected ? 'true' : 'false');

      if (isActive && isSelected) setText(card.stateBadge, 'ACTIVE · SELECTED');
      else if (isActive) setText(card.stateBadge, 'ACTIVE');
      else if (isSelected) setText(card.stateBadge, 'SELECTED');
      else setText(card.stateBadge, 'AVAILABLE');

      setText(card.tierLabelEl, `CURRENT BONUSES · ${tierLabelForStage(mods.stage)}`);
      setText(card.currentStatsEl, formatStatsSummary(mods.stats));

      if (mods.midPerkUnlocked) {
        setText(card.activePerkTitleEl, `${def.earlyBonus.label} + ${def.midPerk.name} (ACTIVE)`);
        setText(card.activePerkDescEl, def.midPerk.description);
      } else {
        setText(
          card.activePerkTitleEl,
          `${def.earlyBonus.label} · LV ${CHASSIS_MID_STAGE_LEVEL} UNLOCKS ${def.midPerk.name.toUpperCase()}`,
        );
        setText(card.activePerkDescEl, def.earlyBonus.description);
      }

      toggleClass(card.keystoneBoxEl, 'is-unlocked', mods.endgameKeystoneUnlocked);
      setAttr(card.keystoneBoxEl, 'data-unlocked', mods.endgameKeystoneUnlocked ? 'true' : 'false');
      setText(
        card.keystoneKickerEl,
        mods.endgameKeystoneUnlocked
          ? `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE · UNLOCKED`
          : `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE PREVIEW`,
      );
      setText(card.keystoneNameEl, def.endgameKeystone.name);
      setText(card.keystoneStatsEl, formatStatsSummary(def.endgameKeystone.stats));
      setText(card.keystoneDescEl, def.endgameKeystone.description);
    }

    applyBtn.disabled = disabled;
    setAttr(applyBtn, 'disabled', disabled ? '' : null);
    setAttr(applyBtn, 'aria-disabled', disabled ? 'true' : 'false');
    toggleClass(applyBtn, 'is-disabled', disabled);

    if (currentState.statusMessage) {
      setText(statusEl, currentState.statusMessage);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', true);
    } else if (!affordable) {
      setText(statusEl, `INSUFFICIENT SCRIP: NEED ${cost.scrip} SCRIP (HAVE ${scrip}).`);
      toggleClass(statusEl, 'is-error', true);
      toggleClass(statusEl, 'is-ok', false);
    } else if (sameProfile) {
      setText(statusEl, `${activeDef.name.toUpperCase()} IS ALREADY ACTIVE. PICK ANOTHER PROFILE.`);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', false);
    } else {
      const targetName = CHASSIS_PROFILES[selectedProfileId].name.toUpperCase();
      setText(statusEl, `READY TO RECONFIGURE TO ${targetName} (${cost.badgeText}).`);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', true);
    }
  }

  const cardClickHandlers = profileCards.map((card) => {
    const handler = () => {
      if (disposed) return;
      selectedProfileId = card.profileId;
      currentState = { ...currentState, statusMessage: null };
      options.onSelectProfile?.(card.profileId);
      render();
    };
    card.cardBtn.addEventListener?.('click', handler);
    return { btn: card.cardBtn, handler };
  });

  const onApplyClick = (): void => {
    if (disposed) return;
    const { cost, disabled } = computeApplyStatus(currentState);
    if (disabled) return;

    const previousProfileId = currentState.activeProfileId;
    const nextProfileId = selectedProfileId;
    const unitLevel = cost.unitLevel;
    const currentScrip = Math.max(
      0,
      Math.floor(Number.isFinite(currentState.scrip) ? currentState.scrip : 0),
    );
    const nextScrip = Math.max(0, currentScrip - cost.scrip);

    updateActiveSlotChassisProfile(nextProfileId, options.storage);

    currentState = {
      ...currentState,
      activeProfileId: nextProfileId,
      selectedProfileId: nextProfileId,
      scrip: nextScrip,
      statusMessage: `RECONFIGURED TO ${CHASSIS_PROFILES[nextProfileId].name.toUpperCase()}.`,
    };
    render();

    options.onApplyReconfiguration?.({
      previousProfileId,
      nextProfileId,
      unitLevel,
      scripCost: cost.scrip,
      free: cost.free,
    });
  };

  const onCloseClick = (): void => {
    if (disposed) return;
    options.onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      options.onClose?.();
      return;
    }
    trapTab(el, e);
  };

  applyBtn.addEventListener?.('click', onApplyClick);
  closeBtn.addEventListener?.('click', onCloseClick);
  el.addEventListener?.('keydown', onKeyDown);

  if (root) root.append(el);

  function update(viewModel: CalibrationBenchViewModel): void {
    if (disposed) return;
    if (viewModel.selectedProfileId && CHASSIS_PROFILE_IDS.includes(viewModel.selectedProfileId)) {
      selectedProfileId = viewModel.selectedProfileId;
      hasInitializedSelection = true;
    } else if (!hasInitializedSelection) {
      selectedProfileId = viewModel.activeProfileId;
      hasInitializedSelection = true;
    }
    currentState = { ...viewModel };
    render();
  }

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

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const entry of cardClickHandlers) {
      entry.btn.removeEventListener?.('click', entry.handler);
    }
    applyBtn.removeEventListener?.('click', onApplyClick);
    closeBtn.removeEventListener?.('click', onCloseClick);
    el.removeEventListener?.('keydown', onKeyDown);
    detachNode(el);

    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.calibration-bench-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  render();
  setVisible(Boolean(options.visible));

  return {
    el,
    update,
    setVisible,
    isVisible: () => visible,
    getSelectedProfileId: () => selectedProfileId,
    dispose,
  };
}
