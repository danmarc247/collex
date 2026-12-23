/** Style sheet of the bench. */

export const CALIBRATION_BENCH_STYLE_TESTID = 'calibration-bench-style';

export const CALIBRATION_BENCH_CSS = `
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
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-mid);
  border-top: 2px solid var(--ui-accent-primary);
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
  outline: 2px solid var(--ui-accent-primary);
  outline-offset: 2px;
}
.cbp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 16px;
  background: var(--ui-surface-elevated);
  border-bottom: 1px solid var(--ui-border-subtle);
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
  color: var(--ui-accent-primary);
}
.cbp-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ui-ink);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cbp-chip.is-scrip {
  border-color: var(--ui-border-mid);
  color: var(--ui-ink);
}
.cbp-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid var(--ui-ink);
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.cbp-close:hover {
  background: var(--ui-ink);
  color: var(--ui-on-accent);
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
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-subtle);
}
.cbp-greeting {
  margin: 0;
  font-size: 13px;
  color: var(--ui-ink-soft);
}
.cbp-cost-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border: 1px solid var(--ui-accent-primary);
  background: var(--ui-primary-deep);
  color: var(--ui-accent-primary);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cbp-cost-badge.is-paid {
  border-color: var(--ui-accent-warn);
  background: var(--ui-warn-deep);
  color: var(--ui-warn-ink);
}
.cbp-cost-badge.is-insufficient {
  border-color: var(--ui-danger-soft);
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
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
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-subtle);
  border-top: 3px solid var(--ui-border-mid);
  color: var(--ui-ink);
  text-align: left;
  cursor: pointer;
}
.cbp-card:hover {
  border-color: var(--ui-border-strong);
  background: var(--ui-surface-raised);
}
.cbp-card.is-selected {
  border-color: var(--ui-accent-primary);
  background: var(--ui-surface-raised);
}
.cbp-card.is-active {
  border-left-color: var(--ui-accent-primary);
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
  color: var(--ui-ink);
}
.cbp-card-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-base);
  color: var(--ui-ink-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.cbp-card.is-active .cbp-card-badge {
  border-color: var(--ui-accent-primary);
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.cbp-card.is-selected:not(.is-active) .cbp-card-badge {
  border-color: var(--ui-accent-primary);
  color: var(--ui-accent-primary);
}
.cbp-tagline {
  margin: 0;
  font-size: 12px;
  color: var(--ui-ink-soft);
  line-height: 1.4;
}
.cbp-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-faint);
}
.cbp-block-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-accent-primary);
}
.cbp-stats-line {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--ui-ink);
}
.cbp-perk-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--ui-ink);
}
.cbp-perk-desc {
  margin: 0;
  font-size: 12px;
  color: var(--ui-ink-soft);
  line-height: 1.35;
}
.cbp-keystone-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-accent-warn);
}
.cbp-keystone-block.is-unlocked {
  border-left-color: var(--ui-accent-primary);
  background: var(--ui-primary-deep);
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
  color: var(--ui-warn-ink);
}
.cbp-keystone-block.is-unlocked .cbp-keystone-kicker {
  color: var(--ui-accent-primary);
}
.cbp-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: var(--ui-surface-elevated);
  border-top: 1px solid var(--ui-border-subtle);
}
.cbp-status {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--ui-ink-soft);
}
.cbp-status.is-error {
  color: var(--ui-danger-soft);
}
.cbp-status.is-ok {
  color: var(--ui-accent-primary);
}
.cbp-apply-btn {
  appearance: none;
  min-height: 36px;
  padding: 8px 16px;
  border: 1px solid var(--ui-accent-primary);
  background: var(--ui-primary-deep);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.cbp-apply-btn:hover:not([disabled]) {
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.cbp-apply-btn[disabled],
.cbp-apply-btn[aria-disabled="true"] {
  border-color: var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-muted);
  cursor: not-allowed;
}
`;
