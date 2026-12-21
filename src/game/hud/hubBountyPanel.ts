/**
 * Read-only Swiss-brutalist Sector 01 Dispatch & Bounty Board HUD Panel (`src/game/hud/hubBountyPanel.ts`).
 *
 * Renders:
 *  1. Active Shift Bounties (progress bars, ACTIVE/COMPLETED/CLAIMED status tags, scrip + tier badges, CLAIM button)
 *  2. Sector 01 Threat Dossier (active Rare affixes, VULC-9 SLAG CONSTRUCT phase warnings, Progressive Rarity ceiling & next milestone)
 *  3. Direct Wing Deployment Selector (Wing 1..5, locked wings disabled with aria-disabled="true", unlocked wings emit onDeployWing)
 *  4. Accessible modal chrome (role="dialog", aria-modal="true", >= 12px typography floor, WCAG-AA contrast, scoped <style>)
 *
 * Never mutates ECS or simulation state directly; user actions emit callbacks only.
 */
import { animateDialogReveal, cancelDialogReveal } from '../../engine/gsapUi';
import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../sim/content/contracts';
import { TIER_NAMES } from '../../sim/items';
import type { Tier } from '../../sim/items/types';
import {
  type BountyStatus,
  buildSector1ThreatDossier,
  getWingDeploymentOptions,
  type HubBountiesState,
  type RareAffixIntel,
  type Sector1DeploymentOption,
  type Sector1ThreatDossier,
  type Sector1WingIndex,
  type ShiftBounty,
} from '../../sim/systems/hubBounties';
import { SECTOR_02_ZONE_DIRECTORY, SECTOR_02_ZONE_IDS } from '../contracts/outpostSnapshots';
import { clear, focusFirst, h, setAttr, setHidden, setStyle, setText, toggleClass, trapTab } from './dom';

export type WingDeploymentOption = Sector1DeploymentOption;

export interface HubBountyPanelCallbacks {
  readonly onClaim?: (bountyId: string) => void;
  readonly onDeployWing?: (wing: Sector1WingIndex) => void;
  readonly onDeploySector2Zone?: (zoneId: Sector2ZoneIdContract) => void;
  readonly onClose?: () => void;
}

export interface HubBountyPanel {
  readonly el: HTMLElement;
  update(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

export const HUB_BOUNTY_PANEL_STYLE_TESTID = 'hub-bounty-panel-style';

const BOUNTY_STATUS_LABELS: Readonly<Record<BountyStatus, string>> = Object.freeze({
  active: 'ACTIVE',
  completed: 'COMPLETED',
  claimed: 'CLAIMED',
});

const TIER_ACCENT_HEX: Readonly<Record<Tier, string>> = Object.freeze({
  1: '#f5f5f7',
  2: '#4ade80',
  3: '#60a5fa',
  4: '#c084fc',
  5: '#fb923c',
  6: '#ff6b81',
});

export const HUB_BOUNTY_PANEL_CSS = `
.hub-bounty-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 40;
  width: min(1040px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #4a4e58;
  border-top: 3px solid #18e0d0;
  border-radius: 0;
  box-sizing: border-box;
  overflow: hidden;
  pointer-events: auto;
  font-family: var(--font-body, "Inter", "Noto Sans", system-ui, sans-serif);
  font-size: 14px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.hub-bounty-panel[hidden] {
  display: none !important;
}
.hub-bounty-panel *,
.hub-bounty-panel *::before,
.hub-bounty-panel *::after {
  box-sizing: border-box;
}
.hub-bounty-panel :focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 2px;
}
.hub-bounty-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  background: #0a0a0c;
  border-bottom: 1px solid #3a3d45;
  flex-wrap: wrap;
}
.hub-bounty-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hub-bounty-title {
  margin: 0;
  font-family: var(--font-display, "Inter", "Noto Sans", system-ui, sans-serif);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.hub-bounty-shift-meta {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #b4b6be;
}
.hub-bounty-close {
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid #525663;
  background: #000000;
  color: #f5f5f7;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  border-radius: 0;
}
.hub-bounty-close:hover {
  border-color: #18e0d0;
  background: #0b1c1c;
}
.hub-bounty-body {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 16px;
  padding: 16px 18px 18px;
  overflow-y: auto;
}
@media (max-width: 820px) {
  .hub-bounty-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
.hub-bounty-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.hub-bounty-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
}
.hub-bounty-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid #2b2d34;
  padding-bottom: 6px;
  flex-wrap: wrap;
}
.hub-bounty-section-title {
  margin: 0;
  font-family: var(--font-display, "Inter", "Noto Sans", system-ui, sans-serif);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.hub-bounty-section-sub {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  color: #b4b6be;
}
.hub-bounty-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hub-bounty-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: #000000;
  border: 1px solid #3a3d45;
  border-left: 3px solid #60a5fa;
}
.hub-bounty-card[data-status="completed"] {
  border-left-color: #18e0d0;
  border-color: #1f6b66;
}
.hub-bounty-card[data-status="claimed"] {
  border-left-color: #4ade80;
  opacity: 0.92;
}
.hub-bounty-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.hub-bounty-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #f5f5f7;
  letter-spacing: 0.04em;
}
.hub-bounty-status {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid #4a4e58;
  background: #121318;
  color: #f5f5f7;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.hub-bounty-status[data-status="completed"] {
  border-color: #18e0d0;
  background: #18e0d0;
  color: #000000;
}
.hub-bounty-status[data-status="claimed"] {
  border-color: #4ade80;
  background: #0a2414;
  color: #86efac;
}
.hub-bounty-desc {
  margin: 0;
  font-size: 13px;
  color: #d0d2da;
}
.hub-bounty-progress-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hub-bounty-progress-track {
  flex: 1 1 auto;
  height: 10px;
  padding: 1px;
  background: #000000;
  border: 1px solid #3a3d45;
}
.hub-bounty-progress-fill {
  height: 100%;
  width: 0%;
  background: #60a5fa;
}
.hub-bounty-card[data-status="completed"] .hub-bounty-progress-fill {
  background: #18e0d0;
}
.hub-bounty-card[data-status="claimed"] .hub-bounty-progress-fill {
  background: #4ade80;
}
.hub-bounty-progress-num {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #f5f5f7;
  white-space: nowrap;
}
.hub-bounty-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.hub-bounty-rewards {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.hub-bounty-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid #3a3d45;
  background: #121318;
  color: #f5f5f7;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.hub-bounty-badge-scrip {
  border-color: #ffb347;
  color: #ffb347;
}
.hub-bounty-claim-btn {
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid #18e0d0;
  background: #18e0d0;
  color: #000000;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  border-radius: 0;
}
.hub-bounty-claim-btn:hover:not(:disabled) {
  background: #7ef2e8;
}
.hub-bounty-claim-btn:disabled,
.hub-bounty-claim-btn[aria-disabled="true"] {
  border-color: #3a3d45;
  background: #121318;
  color: #a8aab3;
  cursor: not-allowed;
}
.hub-bounty-wings-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hub-bounty-wing-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid #3a3d45;
  border-left: 3px solid #60a5fa;
  background: #000000;
  color: #f5f5f7;
  text-align: left;
  cursor: pointer;
  border-radius: 0;
  font-size: 13px;
}
.hub-bounty-wing-btn:hover:not(:disabled) {
  border-color: #18e0d0;
  background: #091818;
}
.hub-bounty-wing-btn.is-selected {
  border-color: #18e0d0;
  border-left-color: #18e0d0;
  background: #082020;
}
.hub-bounty-wing-btn:disabled,
.hub-bounty-wing-btn[aria-disabled="true"] {
  border-color: #2b2d34;
  border-left-color: #3a3d45;
  background: #070709;
  color: #a8aab3;
  cursor: not-allowed;
}
.hub-bounty-wing-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.hub-bounty-wing-name {
  font-size: 13px;
  font-weight: 700;
  color: inherit;
}
.hub-bounty-wing-threat {
  font-size: 12px;
  color: #b4b6be;
}
.hub-bounty-wing-tags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.hub-bounty-wing-tag {
  padding: 2px 7px;
  border: 1px solid #3a3d45;
  background: #121318;
  color: #f5f5f7;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}
.hub-bounty-wing-btn.is-selected .hub-bounty-wing-tag-state {
  border-color: #18e0d0;
  background: #18e0d0;
  color: #000000;
}
.hub-bounty-wing-btn[aria-disabled="true"] .hub-bounty-wing-tag-state {
  border-color: #3a3d45;
  background: #121318;
  color: #a8aab3;
}
.hub-bounty-rarity-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: #000000;
  border: 1px solid #3a3d45;
  border-left: 3px solid #ffb347;
}
.hub-bounty-rarity-ceiling {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 13px;
  font-weight: 700;
  color: #ffb347;
}
.hub-bounty-rarity-milestone {
  margin: 0;
  font-size: 13px;
  color: #e4e6ed;
}
.hub-bounty-affixes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hub-bounty-affix-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: #000000;
  border: 1px solid #3a3d45;
  border-left: 3px solid #ff6b81;
}
.hub-bounty-affix-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.hub-bounty-affix-name {
  font-size: 13px;
  font-weight: 700;
  color: #f5f5f7;
}
.hub-bounty-affix-tag {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  color: #ff8a9c;
}
.hub-bounty-affix-summary {
  margin: 0;
  font-size: 12px;
  color: #d0d2da;
}
.hub-bounty-affix-counter {
  margin: 0;
  font-size: 12px;
  color: #7ee8df;
}
.hub-bounty-boss-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: #000000;
  border: 1px solid #6b1d29;
  border-left: 3px solid #ff6b81;
}
.hub-bounty-boss-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.hub-bounty-boss-name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.hub-bounty-boss-status {
  padding: 2px 8px;
  border: 1px solid #ff6b81;
  background: #3a0710;
  color: #ffd6dc;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}
.hub-bounty-boss-status.is-defeated {
  border-color: #4ade80;
  background: #0a2414;
  color: #86efac;
}
.hub-bounty-boss-meta {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  color: #c8cad4;
}
.hub-bounty-boss-phases {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hub-bounty-boss-phase {
  padding: 6px 8px;
  background: #0a0a0c;
  border: 1px solid #2b2d34;
}
.hub-bounty-boss-phase-head {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  color: #ffb347;
}
.hub-bounty-boss-phase-warn {
  margin: 2px 0 0;
  font-size: 12px;
  color: #d8dae2;
}
.hub-bounty-boss-note {
  margin: 0;
  font-size: 12px;
  color: #b4b6be;
}
.hub-bounty-empty {
  padding: 10px 12px;
  border: 1px dashed #3a3d45;
  color: #b4b6be;
  font-size: 13px;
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
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', HUB_BOUNTY_PANEL_STYLE_TESTID);
  styleEl.textContent = HUB_BOUNTY_PANEL_CSS;
  host.append(styleEl);
  return styleEl;
}

function safeFocus(el: HTMLElement | null | undefined): void {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    // Ignore focus failures in headless stub DOMs.
  }
}

function captureFocusKey(rootEl: HTMLElement): string | null {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return null;
  if (typeof rootEl.contains === 'function' && !rootEl.contains(active)) return null;
  if (typeof active.getAttribute === 'function') {
    return active.getAttribute('data-focus-key');
  }
  return active.dataset?.focusKey ?? null;
}

function restoreFocusKey(rootEl: HTMLElement, key: string | null): void {
  if (!key || typeof rootEl.querySelectorAll !== 'function') return;
  const candidates = rootEl.querySelectorAll('[data-focus-key]');
  for (const node of candidates) {
    if (node.getAttribute('data-focus-key') === key) {
      safeFocus(node as HTMLElement);
      return;
    }
  }
}

function maybeAnimateReveal(el: HTMLElement): void {
  if (
    typeof window === 'undefined' ||
    window.location == null ||
    typeof document === 'undefined' ||
    typeof el.querySelector !== 'function'
  ) {
    return;
  }
  try {
    animateDialogReveal(el);
  } catch {
    // Graceful no-op under minimal DOM stubs.
  }
}

function maybeCancelReveal(el: HTMLElement): void {
  try {
    cancelDialogReveal(el);
  } catch {
    // Graceful no-op under minimal DOM stubs.
  }
}

function renderBountyCard(bounty: ShiftBounty, onClaim: (bountyId: string) => void): HTMLElement {
  const safeTarget = Math.max(1, bounty.target);
  const safeProgress = Math.max(0, Math.min(safeTarget, bounty.progress));
  const pct = Math.max(0, Math.min(100, Math.round((safeProgress / safeTarget) * 100)));
  const statusLabel = BOUNTY_STATUS_LABELS[bounty.status];
  const tierName = TIER_NAMES[bounty.rewardTier] ?? `Tier ${bounty.rewardTier}`;
  const tierColor = TIER_ACCENT_HEX[bounty.rewardTier] ?? '#f5f5f7';

  const fillEl = h('div', {
    class: 'hub-bounty-progress-fill',
    'data-testid': `hub-bounty-progress-fill-${bounty.id}`,
  });
  setStyle(fillEl, 'width', `${pct}%`);

  const trackEl = h(
    'div',
    {
      class: 'hub-bounty-progress-track',
      'data-testid': `hub-bounty-progress-track-${bounty.id}`,
      role: 'progressbar',
      'aria-label': `${bounty.title} progress`,
      'aria-valuemin': 0,
      'aria-valuemax': safeTarget,
      'aria-valuenow': safeProgress,
    },
    fillEl,
  );

  const tierBadge = h('span', {
    class: 'hub-bounty-badge',
    'data-testid': `hub-bounty-reward-tier-${bounty.id}`,
    text: `T${bounty.rewardTier} ${tierName.toUpperCase()} · ${bounty.rewardSlot.toUpperCase()} LV.${bounty.rewardLevel}`,
  });
  setStyle(tierBadge, 'border-color', tierColor);
  setStyle(tierBadge, 'color', tierColor);

  const isClaimable = bounty.status === 'completed';
  const isClaimed = bounty.status === 'claimed';
  const claimBtn = h('button', {
    type: 'button',
    class: 'hub-bounty-claim-btn',
    'data-testid': `hub-bounty-claim-${bounty.id}`,
    'data-bounty-id': bounty.id,
    'data-focus-key': `claim:${bounty.id}`,
    'aria-label': isClaimable
      ? `Claim bounty ${bounty.title}`
      : isClaimed
        ? `Bounty ${bounty.title} claimed`
        : `Bounty ${bounty.title} in progress`,
    'aria-disabled': isClaimable ? 'false' : 'true',
    disabled: !isClaimable,
    text: isClaimed ? 'CLAIMED' : 'CLAIM',
  });
  claimBtn.disabled = !isClaimable;
  claimBtn.addEventListener('click', () => {
    if (!isClaimable) return;
    onClaim(bounty.id);
  });

  return h(
    'article',
    {
      class: 'hub-bounty-card',
      'data-testid': `hub-bounty-card-${bounty.id}`,
      'data-bounty-id': bounty.id,
      'data-status': bounty.status,
    },
    h(
      'div',
      { class: 'hub-bounty-card-top' },
      h('span', { class: 'hub-bounty-card-title', text: bounty.title }),
      h('span', {
        class: 'hub-bounty-status',
        'data-testid': `hub-bounty-status-${bounty.id}`,
        'data-status': bounty.status,
        text: statusLabel,
      }),
    ),
    h('p', { class: 'hub-bounty-desc', text: bounty.description }),
    h(
      'div',
      { class: 'hub-bounty-progress-row' },
      trackEl,
      h('span', {
        class: 'hub-bounty-progress-num',
        'data-testid': `hub-bounty-progress-num-${bounty.id}`,
        text: `${safeProgress} / ${safeTarget}`,
      }),
    ),
    h(
      'div',
      { class: 'hub-bounty-card-foot' },
      h(
        'div',
        { class: 'hub-bounty-rewards' },
        h('span', {
          class: 'hub-bounty-badge hub-bounty-badge-scrip',
          'data-testid': `hub-bounty-reward-scrip-${bounty.id}`,
          text: `+${bounty.rewardScrip} SCRIP`,
        }),
        tierBadge,
      ),
      claimBtn,
    ),
  );
}

function renderWingButton(
  opt: Sector1DeploymentOption,
  onDeployWing: (wing: Sector1WingIndex) => void,
): HTMLElement {
  const locked = !opt.unlocked;
  const stateLabel = locked
    ? 'LOCKED'
    : opt.selected
      ? 'SELECTED'
      : opt.isLatestCheckpoint
        ? 'CHECKPOINT'
        : 'UNLOCKED';

  const btn = h(
    'button',
    {
      type: 'button',
      class: `hub-bounty-wing-btn ${opt.selected ? 'is-selected' : ''}`.trim(),
      'data-testid': `hub-bounty-wing-${opt.wing}`,
      'data-wing': String(opt.wing),
      'data-unlocked': opt.unlocked ? 'true' : 'false',
      'data-selected': opt.selected ? 'true' : 'false',
      'data-focus-key': `wing:${opt.wing}`,
      'aria-disabled': locked ? 'true' : 'false',
      'aria-pressed': opt.unlocked ? (opt.selected ? 'true' : 'false') : null,
      disabled: locked,
    },
    h(
      'div',
      { class: 'hub-bounty-wing-info' },
      h('span', { class: 'hub-bounty-wing-name', text: `WING ${opt.wing} // ${opt.name.toUpperCase()}` }),
      h('span', { class: 'hub-bounty-wing-threat', text: opt.threatLabel }),
    ),
    h(
      'div',
      { class: 'hub-bounty-wing-tags' },
      h('span', { class: 'hub-bounty-wing-tag', text: `LV.${opt.recommendedLevel}` }),
      h('span', {
        class: 'hub-bounty-wing-tag hub-bounty-wing-tag-state',
        'data-testid': `hub-bounty-wing-state-${opt.wing}`,
        text: stateLabel,
      }),
    ),
  );
  btn.disabled = locked;
  btn.addEventListener('click', () => {
    if (locked) return;
    onDeployWing(opt.wing);
  });
  return btn;
}

function renderAffixCard(affix: RareAffixIntel): HTMLElement {
  return h(
    'div',
    {
      class: 'hub-bounty-affix-card',
      'data-testid': `hub-bounty-affix-${affix.id}`,
      'data-affix-id': affix.id,
    },
    h(
      'div',
      { class: 'hub-bounty-affix-head' },
      h('span', { class: 'hub-bounty-affix-name', text: affix.name }),
      h('span', { class: 'hub-bounty-affix-tag', text: affix.threatTag }),
    ),
    h('p', { class: 'hub-bounty-affix-summary', text: affix.summary }),
    h('p', { class: 'hub-bounty-affix-counter', text: `COUNTER: ${affix.countermeasure}` }),
  );
}

/**
 * Creates the Sector 01 Dispatch & Bounty Board accessible modal panel.
 */
export function createHubBountyPanel(
  callbacks: HubBountyPanelCallbacks = {},
  root?: HTMLElement | null,
): HubBountyPanel {
  const injectedStyle = mountScopedStyle(root);

  const titleEl = h('h2', {
    id: 'hub-bounty-panel-title',
    class: 'hub-bounty-title',
    'data-testid': 'hub-bounty-title',
    text: 'SECTOR 01 // DISPATCH & BOUNTY BOARD',
  });
  const shiftMetaEl = h('div', {
    class: 'hub-bounty-shift-meta',
    'data-testid': 'hub-bounty-shift-meta',
    text: 'OUTPOST-04 // SHIFT #0',
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'hub-bounty-close',
    'data-testid': 'hub-bounty-close',
    'data-focus-key': 'close',
    'aria-label': 'Close dispatch and bounty board',
    text: 'CLOSE [ESC]',
  });

  const headerEl = h(
    'header',
    { class: 'hub-bounty-header' },
    h('div', { class: 'hub-bounty-title-wrap' }, titleEl, shiftMetaEl),
    closeBtn,
  );

  const bountyCountEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-count',
    text: '0 / 0 COMPLETED',
  });
  const bountyListEl = h('div', {
    class: 'hub-bounty-list',
    'data-testid': 'hub-bounty-list',
  });
  const bountiesSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-list-section',
      'aria-label': 'Active Shift Bounties',
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'ACTIVE SHIFT BOUNTIES' }),
      bountyCountEl,
    ),
    bountyListEl,
  );

  const wingsSummaryEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-wings-summary',
    text: 'CHECKPOINT WING 1',
  });
  const wingsListEl = h('div', {
    class: 'hub-bounty-wings-grid',
    'data-testid': 'hub-bounty-wings',
  });
  const wingsSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-wings-section',
      'aria-label': 'Direct Wing Deployment',
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'DIRECT WING DEPLOYMENT' }),
      wingsSummaryEl,
    ),
    wingsListEl,
  );

  const dossierHeaderSubEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-dossier-sector',
    text: 'CORRODED NOIR',
  });
  const rarityCeilingEl = h('div', {
    class: 'hub-bounty-rarity-ceiling',
    'data-testid': 'hub-bounty-rarity-ceiling',
    text: 'UNLOCK CEILING: TIER 2 (UNCOMMON)',
  });
  const rarityMilestoneEl = h('p', {
    class: 'hub-bounty-rarity-milestone',
    'data-testid': 'hub-bounty-rarity-milestone',
    text: 'NEXT MILESTONE: Defeat VULC-9 SLAG CONSTRUCT in Wing 5.',
  });
  const rarityBoxEl = h(
    'div',
    { class: 'hub-bounty-rarity-box', 'data-testid': 'hub-bounty-rarity' },
    rarityCeilingEl,
    rarityMilestoneEl,
  );

  const affixesListEl = h('div', {
    class: 'hub-bounty-affixes',
    'data-testid': 'hub-bounty-affixes',
  });

  const bossBoxEl = h('div', {
    class: 'hub-bounty-boss-box',
    'data-testid': 'hub-bounty-boss',
  });

  const dossierSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-dossier-section',
      'aria-label': 'Sector 01 Threat Dossier',
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 01 // THREAT DOSSIER' }),
      dossierHeaderSubEl,
    ),
    rarityBoxEl,
    affixesListEl,
    bossBoxEl,
  );

  const s2ZonesSummaryEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-s2-summary',
    text: '0 / 3 CLEARED',
  });
  const s2ZonesListEl = h('div', {
    class: 'hub-bounty-wings-grid',
    'data-testid': 'hub-bounty-s2-zones',
  });
  const s2DispatchSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-s2-dispatch-section',
      'aria-label': 'Sector 2 Foundry Zone Deployment',
      hidden: true,
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 02 // FOUNDRY ZONE DISPATCH' }),
      s2ZonesSummaryEl,
    ),
    s2ZonesListEl,
  );
  setHidden(s2DispatchSectionEl, true);

  const s2DossierSummaryEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-s2-standing',
    text: 'STANDING T0 · RESTOCK T1',
  });
  const s2BossListEl = h('div', {
    class: 'hub-bounty-list',
    'data-testid': 'hub-bounty-s2-dossier',
  });
  const s2DossierSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-s2-dossier-section',
      'aria-label': 'Sector 2 Foundry Threat Dossier',
      hidden: true,
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 02 // THREAT & CLEARANCE DOSSIER' }),
      s2DossierSummaryEl,
    ),
    s2BossListEl,
  );
  setHidden(s2DossierSectionEl, true);

  const bodyEl = h(
    'div',
    { class: 'hub-bounty-body' },
    h('div', { class: 'hub-bounty-col' }, bountiesSectionEl, wingsSectionEl, s2DispatchSectionEl),
    h('div', { class: 'hub-bounty-col' }, dossierSectionEl, s2DossierSectionEl),
  );

  const el = h(
    'section',
    {
      class: 'hub-bounty-panel',
      'data-testid': 'hub-bounty-panel',
      'data-visible': 'false',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'hub-bounty-panel-title',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    headerEl,
    bodyEl,
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;
  let visible = false;
  let returnFocusEl: HTMLElement | null = null;

  const emitClose = () => {
    if (disposed) return;
    callbacks.onClose?.();
  };
  const emitClaim = (bountyId: string) => {
    if (disposed) return;
    callbacks.onClaim?.(bountyId);
  };
  const emitDeployWing = (wing: Sector1WingIndex) => {
    if (disposed) return;
    callbacks.onDeployWing?.(wing);
  };
  const emitDeploySector2Zone = (zoneId: Sector2ZoneIdContract) => {
    if (disposed) return;
    callbacks.onDeploySector2Zone?.(zoneId);
  };

  closeBtn.addEventListener('click', emitClose);
  el.addEventListener('keydown', (e: KeyboardEvent) => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault?.();
      emitClose();
      return;
    }
    if (e.key === 'Tab' && typeof (el as { closest?: unknown }).closest === 'function') {
      trapTab(el, e);
    }
  });

  function setVisible(on: boolean): void {
    if (disposed) return;
    const next = Boolean(on);
    if (next === visible) return;
    visible = next;

    setHidden(el, !next);
    setAttr(el, 'data-visible', next ? 'true' : 'false');
    setAttr(el, 'aria-hidden', next ? 'false' : 'true');
    setStyle(el, 'display', next ? 'flex' : 'none');

    if (next) {
      if (typeof document !== 'undefined') {
        const active = document.activeElement;
        returnFocusEl =
          active && typeof (active as HTMLElement).focus === 'function' && active !== document.body
            ? (active as HTMLElement)
            : null;
      }
      maybeAnimateReveal(el);
      if (typeof (closeBtn as { closest?: unknown }).closest === 'function') {
        focusFirst(el);
      } else {
        safeFocus(closeBtn);
      }
    } else {
      maybeCancelReveal(el);
      if (returnFocusEl && returnFocusEl.isConnected !== false) {
        safeFocus(returnFocusEl);
      }
      returnFocusEl = null;
    }
  }

  function update(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth = 0,
  ): void {
    if (disposed) return;

    const focusKey = captureFocusKey(el);
    const isOutpost2 = hubDepth === 1;
    setAttr(el, 'data-hub-depth', String(hubDepth));
    setText(
      titleEl,
      isOutpost2 ? 'SECTOR 02 // FOUNDRY DISPATCH BOARD' : 'SECTOR 01 // DISPATCH & BOUNTY BOARD',
    );
    setHidden(bountiesSectionEl, isOutpost2);
    setHidden(wingsSectionEl, isOutpost2);
    setHidden(dossierSectionEl, isOutpost2);

    const showS2 = isOutpost2 || Boolean(outpost2);
    setHidden(s2DispatchSectionEl, !showS2);
    setHidden(s2DossierSectionEl, !showS2);

    if (showS2) {
      const s2Cleared = new Set<string>(
        SECTOR_02_ZONE_IDS.filter((id) => outpost2?.zoneClearances?.[id] === 'cleared'),
      );
      const exitsAuthorized =
        s2Cleared.size >= SECTOR_02_ZONE_IDS.length || Boolean(outpost2?.capstoneDefeated);
      setText(s2ZonesSummaryEl, `${s2Cleared.size} / ${SECTOR_02_ZONE_IDS.length} CLEARED`);
      setText(
        s2DossierSummaryEl,
        outpost2
          ? `STANDING T${outpost2.standingTier} (${outpost2.standingPoints} PTS) · RESTOCK T${outpost2.restockTier}`
          : 'STANDING T1 · RESTOCK T1',
      );
      clear(s2ZonesListEl);
      for (const zoneId of SECTOR_02_ZONE_IDS) {
        const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
        const cleared = s2Cleared.has(zoneId);
        const btn = h(
          'button',
          {
            type: 'button',
            class: 'hub-bounty-wing-btn',
            'data-testid': `hub-bounty-deploy-s2-${zoneId}`,
            'data-zone-id': zoneId,
            'data-cleared': cleared ? 'true' : 'false',
            'data-focus-key': `deploy-s2-${zoneId}`,
          },
          h('span', { class: 'hub-bounty-wing-code', text: `${meta.code} · ${meta.label.toUpperCase()}` }),
          h('span', {
            class: 'hub-bounty-wing-status',
            text: cleared ? 'CLEARED // RE-DEPLOY' : 'READY // DEPLOY',
          }),
        );
        btn.addEventListener('click', () => emitDeploySector2Zone(zoneId));
        s2ZonesListEl.append(btn);
      }

      clear(s2BossListEl);
      for (const zoneId of SECTOR_02_ZONE_IDS) {
        const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
        const cleared = s2Cleared.has(zoneId);
        s2BossListEl.append(
          h(
            'div',
            {
              class: 'hub-bounty-affix',
              'data-testid': `hub-bounty-s2-threat-${zoneId}`,
            },
            h('div', {
              class: 'hub-bounty-boss-phase-head',
              text: `${meta.code} // ${meta.bossName} [${cleared ? 'NEUTRALIZED' : 'ACTIVE'}]`,
            }),
            h('div', {
              class: 'hub-bounty-boss-phase-warn',
              text: `ZONE: ${meta.label} · HEAT SHIELD CALIBRATION RECOMMENDED`,
            }),
          ),
        );
      }
      s2BossListEl.append(
        h(
          'div',
          {
            class: 'hub-bounty-affix',
            'data-testid': 'hub-bounty-s2-threat-capstone',
          },
          h('div', {
            class: 'hub-bounty-boss-phase-head',
            text: `CAPSTONE // COBALT LEVIATHAN [${outpost2?.capstoneDefeated ? 'NEUTRALIZED' : 'ACTIVE THREAT'}]`,
          }),
          h('div', {
            class: 'hub-bounty-boss-phase-warn',
            text: `EXIT CLEARANCE: ${exitsAuthorized ? 'AUTHORIZED BY LUDO FENNIMORE' : 'CLEAR ALL 3 FOUNDRY ZONES'}`,
          }),
        ),
      );
    }

    const resolvedDossier = dossier !== undefined ? dossier : state ? buildSector1ThreatDossier(state) : null;
    const resolvedWings =
      wings ?? resolvedDossier?.deployment.options ?? (state ? getWingDeploymentOptions(state) : []);

    if (isOutpost2) {
      setText(
        shiftMetaEl,
        outpost2
          ? `OUTPOST II // RESTOCK T${outpost2.restockTier} // STANDING T${outpost2.standingTier}`
          : 'OUTPOST II // SODIUM SANCTUARY',
      );
    } else if (state) {
      setText(shiftMetaEl, `OUTPOST-04 // SHIFT #${state.runCount} // SEED ${state.seed}`);
    } else if (resolvedDossier) {
      setText(
        shiftMetaEl,
        `OUTPOST-04 // SHIFT #${resolvedDossier.runCount} // SEED ${resolvedDossier.seed}`,
      );
    } else {
      setText(shiftMetaEl, 'OUTPOST-04 // DISPATCH OFFLINE');
    }

    // 1. Shift Bounties
    clear(bountyListEl);
    const bounties = state?.bounties ?? [];
    const doneCount = bounties.filter((b) => b.status === 'completed' || b.status === 'claimed').length;
    setText(bountyCountEl, `${doneCount} / ${bounties.length} READY`);
    if (bounties.length === 0) {
      bountyListEl.append(h('div', { class: 'hub-bounty-empty', text: 'No active shift bounties issued.' }));
    } else {
      for (const bounty of bounties) {
        bountyListEl.append(renderBountyCard(bounty, emitClaim));
      }
    }

    // 2. Direct Wing Deployment Selector
    clear(wingsListEl);
    const highestWing = state?.highestUnlockedWing ?? resolvedDossier?.deployment.highestUnlockedWing ?? 1;
    const selectedWing = state?.selectedDeployWing ?? resolvedDossier?.deployment.selectedDeployWing ?? 1;
    setText(wingsSummaryEl, `UNLOCKED W${highestWing} · DEPLOY W${selectedWing}`);

    if (resolvedWings.length === 0) {
      wingsListEl.append(h('div', { class: 'hub-bounty-empty', text: 'No wing checkpoints available.' }));
    } else {
      for (const opt of resolvedWings) {
        wingsListEl.append(renderWingButton(opt, emitDeployWing));
      }
    }

    // 3. Sector 01 Threat Dossier
    clear(affixesListEl);
    clear(bossBoxEl);
    if (resolvedDossier) {
      setText(dossierHeaderSubEl, resolvedDossier.sectorLabel);

      const { rarityStatus, activeRareAffixes, capstoneBoss } = resolvedDossier;
      setText(
        rarityCeilingEl,
        `UNLOCK CEILING: TIER ${rarityStatus.unlockCeiling} (${rarityStatus.ceilingName.toUpperCase()}) · ELITE CEILING: TIER ${rarityStatus.eliteCeiling}`,
      );
      setText(
        rarityMilestoneEl,
        rarityStatus.nextUnlockTier && rarityStatus.nextUnlockTierName
          ? `NEXT MILESTONE (TIER ${rarityStatus.nextUnlockTier} ${rarityStatus.nextUnlockTierName.toUpperCase()}): ${rarityStatus.nextMilestone}`
          : `NEXT MILESTONE: ${rarityStatus.nextMilestone}`,
      );

      if (activeRareAffixes.length === 0) {
        affixesListEl.append(
          h('div', { class: 'hub-bounty-empty', text: 'No active Rare enemy affixes detected.' }),
        );
      } else {
        for (const affix of activeRareAffixes) {
          affixesListEl.append(renderAffixCard(affix));
        }
      }

      const bossStatusEl = h('span', {
        class: `hub-bounty-boss-status ${capstoneBoss.defeated ? 'is-defeated' : ''}`.trim(),
        'data-testid': 'hub-bounty-boss-status',
        text: capstoneBoss.defeated ? 'DEFEATED' : 'ACTIVE THREAT',
      });
      toggleClass(bossStatusEl, 'is-defeated', capstoneBoss.defeated);

      const phasesContainer = h('div', {
        class: 'hub-bounty-boss-phases',
        'data-testid': 'hub-bounty-boss-phases',
      });
      for (const phase of capstoneBoss.phaseWarnings) {
        phasesContainer.append(
          h(
            'div',
            {
              class: 'hub-bounty-boss-phase',
              'data-testid': `hub-bounty-boss-phase-${phase.phase}`,
            },
            h('div', {
              class: 'hub-bounty-boss-phase-head',
              text: `PHASE ${phase.phase} (${phase.hpRange}) // ${phase.title}`,
            }),
            h('p', { class: 'hub-bounty-boss-phase-warn', text: phase.warning }),
          ),
        );
      }

      const rewardTierName =
        TIER_NAMES[capstoneBoss.guaranteedRewardTier] ?? `Tier ${capstoneBoss.guaranteedRewardTier}`;
      bossBoxEl.append(
        h(
          'div',
          { class: 'hub-bounty-boss-head' },
          h('span', {
            class: 'hub-bounty-boss-name',
            'data-testid': 'hub-bounty-boss-name',
            text: capstoneBoss.title,
          }),
          bossStatusEl,
        ),
        h('div', {
          class: 'hub-bounty-boss-meta',
          text: `${capstoneBoss.subtitle} · WING ${capstoneBoss.arenaWing} (${capstoneBoss.arenaName}) · DROP: TIER ${capstoneBoss.guaranteedRewardTier} ${rewardTierName.toUpperCase()}`,
        }),
        phasesContainer,
        h('p', { class: 'hub-bounty-boss-note', text: capstoneBoss.tacticalNote }),
      );
    } else {
      setText(dossierHeaderSubEl, 'DOSSIER UNAVAILABLE');
      setText(rarityCeilingEl, 'UNLOCK CEILING: UNKNOWN');
      setText(rarityMilestoneEl, 'NEXT MILESTONE: Connect to Outpost-04 telemetry.');
      affixesListEl.append(
        h('div', { class: 'hub-bounty-empty', text: 'Sector 01 threat dossier unavailable.' }),
      );
    }

    restoreFocusKey(el, focusKey);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    visible = false;
    maybeCancelReveal(el);
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.hub-bounty-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  return { el, update, setVisible, dispose };
}
