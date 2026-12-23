/** Style sheet of the dispatch and bounty board. */

export const HUB_BOUNTY_PANEL_STYLE_TESTID = 'hub-bounty-panel-style';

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
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-mid);
  border-top: 3px solid var(--ui-accent-primary);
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
  outline: 2px solid var(--ui-accent-primary);
  outline-offset: 2px;
}
.hub-bounty-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  background: var(--ui-surface-elevated);
  border-bottom: 1px solid var(--ui-border-subtle);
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
  color: var(--ui-ink);
}
.hub-bounty-shift-meta {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.hub-bounty-close {
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  border-radius: 0;
}
.hub-bounty-close:hover {
  border-color: var(--ui-accent-primary);
  background: var(--ui-primary-deep);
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
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-subtle);
}
.hub-bounty-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid var(--ui-border-faint);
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
  color: var(--ui-ink);
}
.hub-bounty-section-sub {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  color: var(--ui-ink-soft);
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
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-status-cold);
}
.hub-bounty-card[data-status="completed"] {
  border-left-color: var(--ui-accent-primary);
  border-color: var(--ui-primary-line);
}
.hub-bounty-card[data-status="claimed"] {
  border-left-color: var(--ui-border-strong);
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
  color: var(--ui-ink);
  letter-spacing: 0.04em;
}
.hub-bounty-status {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-raised);
  color: var(--ui-ink);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.hub-bounty-status[data-status="completed"] {
  border-color: var(--ui-accent-primary);
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.hub-bounty-status[data-status="claimed"] {
  border-color: var(--ui-border-strong);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
}
.hub-bounty-desc {
  margin: 0;
  font-size: 13px;
  color: var(--ui-ink-soft);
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
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
}
.hub-bounty-progress-fill {
  height: 100%;
  width: 0%;
  background: var(--ui-status-cold);
}
.hub-bounty-card[data-status="completed"] .hub-bounty-progress-fill {
  background: var(--ui-accent-primary);
}
.hub-bounty-card[data-status="claimed"] .hub-bounty-progress-fill {
  background: var(--ui-ink-muted);
}
.hub-bounty-progress-num {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ui-ink);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-raised);
  color: var(--ui-ink);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.hub-bounty-badge-scrip {
  border-color: var(--ui-accent-warn);
  color: var(--ui-accent-warn);
}
.hub-bounty-claim-btn {
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid var(--ui-accent-primary);
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  border-radius: 0;
}
.hub-bounty-claim-btn:hover:not(:disabled) {
  background: var(--ui-primary-ink);
}
.hub-bounty-claim-btn:disabled,
.hub-bounty-claim-btn[aria-disabled="true"] {
  border-color: var(--ui-border-subtle);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
  cursor: not-allowed;
}
.hub-bounty-panel .hub-bounty-notice {
  margin: 0;
  padding: 6px 10px;
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-soft);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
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
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-status-cold);
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  text-align: left;
  cursor: pointer;
  border-radius: 0;
  font-size: 13px;
}
.hub-bounty-wing-btn:hover:not([aria-disabled="true"]) {
  border-color: var(--ui-accent-primary);
  background: var(--ui-primary-deep);
}
.hub-bounty-wing-btn[aria-disabled="true"] {
  border-color: var(--ui-border-faint);
  border-left-color: var(--ui-border-subtle);
  background: var(--ui-surface-base);
  color: var(--ui-ink-soft);
  cursor: not-allowed;
}
.hub-bounty-rarity-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-accent-warn);
}
.hub-bounty-rarity-ceiling {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 13px;
  font-weight: 700;
  color: var(--ui-accent-warn);
}
.hub-bounty-rarity-milestone {
  margin: 0;
  font-size: 13px;
  color: var(--ui-ink);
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
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-danger-soft);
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
  color: var(--ui-ink);
}
.hub-bounty-affix-tag {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  color: var(--ui-danger-soft);
}
.hub-bounty-affix-summary {
  margin: 0;
  font-size: 12px;
  color: var(--ui-ink-soft);
}
.hub-bounty-affix-counter {
  margin: 0;
  font-size: 12px;
  color: var(--ui-primary-ink);
}
.hub-bounty-boss-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-danger-line);
  border-left: 3px solid var(--ui-danger-soft);
}
.hub-bounty-silhouette {
  flex: 0 0 42px;
  height: 38px;
  background: currentColor;
  clip-path: polygon(36% 4%, 64% 4%, 68% 17%, 91% 13%, 100% 42%, 93% 68%, 78% 68%, 76% 41%, 66% 55%, 80% 98%, 54% 98%, 50% 70%, 46% 98%, 20% 98%, 34% 55%, 24% 41%, 22% 68%, 7% 68%, 0 42%, 9% 13%, 32% 17%);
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
  color: var(--ui-ink);
}
.hub-bounty-boss-status {
  padding: 2px 8px;
  border: 1px solid var(--ui-danger-soft);
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}
.hub-bounty-boss-status.is-defeated {
  border-color: var(--ui-accent-primary);
  background: var(--ui-primary-deep);
  color: var(--ui-primary-ink);
}
.hub-bounty-boss-meta {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  color: var(--ui-ink-soft);
}
.hub-bounty-boss-phases {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hub-bounty-boss-phase {
  padding: 6px 8px;
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-faint);
}
.hub-bounty-boss-phase-head {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  color: var(--ui-accent-warn);
}
.hub-bounty-boss-phase-warn {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--ui-ink-soft);
}
.hub-bounty-boss-note {
  margin: 0;
  font-size: 12px;
  color: var(--ui-ink-soft);
}
.hub-bounty-empty {
  padding: 10px 12px;
  border: 1px dashed var(--ui-border-subtle);
  color: var(--ui-ink-soft);
  font-size: 13px;
}
`;
