/** Style sheet of the panel. */

export const TELEMETRY_WALL_STYLE_TESTID = 'telemetry-wall-style';

export const TELEMETRY_WALL_CSS = `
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
  background: var(--ui-surface-elevated);
  border-bottom: 1px solid var(--ui-border-subtle);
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
  color: var(--ui-accent-primary);
}
.twp-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ui-ink);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-ink);
  border-radius: 0;
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.twp-close:hover {
  background: var(--ui-ink);
  color: var(--ui-on-accent);
}
.twp-close:focus-visible {
  outline: 2px solid var(--ui-accent-primary);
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
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-subtle);
}
.twp-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--ui-border-faint);
}
.twp-section-title {
  margin: 0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.twp-section-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-accent-primary);
}
.twp-section-summary.is-clear {
  color: var(--ui-ink-soft);
}
.twp-section-summary.is-alert {
  color: var(--ui-accent-warn);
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
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-border-mid);
}
.twp-wing-node.is-cleared {
  background: var(--ui-primary-deep);
  border-color: var(--ui-primary-line);
  border-left-color: var(--ui-accent-primary);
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
  color: var(--ui-ink-soft);
}
.twp-wing-badge {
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
  line-height: 1.2;
}
.twp-wing-node.is-cleared .twp-wing-badge {
  border-color: var(--ui-accent-primary);
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.twp-wing-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.twp-wing-node.is-locked .twp-wing-name {
  color: var(--ui-ink-soft);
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
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border-subtle);
}
.twp-stat-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.twp-stat-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ui-ink);
}
.twp-stat-sub {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--ui-ink-soft);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.twp-boss-plaque {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: var(--ui-danger-deep);
  border: 1px solid var(--ui-danger-line);
  border-left: 3px solid var(--ui-danger-soft);
}
.twp-boss-plaque.is-neutralized {
  background: var(--ui-primary-deep);
  border-color: var(--ui-primary-line);
  border-left-color: var(--ui-accent-primary);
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
  color: var(--ui-ink-soft);
}
.twp-boss-status {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid var(--ui-danger-soft);
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.twp-boss-plaque.is-neutralized .twp-boss-status {
  border-color: var(--ui-accent-primary);
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.twp-boss-name {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.twp-boss-detail {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--ui-ink-soft);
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
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-danger-line);
}
.twp-boss-entry.is-neutralized {
  background: var(--ui-primary-deep);
  border-color: var(--ui-primary-line);
  border-left-color: var(--ui-accent-primary);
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
  color: var(--ui-ink-soft);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.twp-boss-entry-badge {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: var(--ui-danger-ink);
}
.twp-boss-entry.is-neutralized .twp-boss-entry-badge {
  color: var(--ui-accent-primary);
}
.twp-boss-entry-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ui-ink);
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
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border-subtle);
  border-left: 3px solid var(--ui-border-mid);
}
.twp-debrief-row.is-unread {
  background: var(--ui-warn-deep);
  border-color: var(--ui-warn-line);
  border-left-color: var(--ui-accent-warn);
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
  color: var(--ui-accent-primary);
}
.twp-debrief-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.twp-debrief-role {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-accent-warn);
  background: var(--ui-accent-warn);
  color: var(--ui-on-accent);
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
  color: var(--ui-ink-soft);
}
.twp-debrief-row.is-unread .twp-debrief-status {
  color: var(--ui-accent-warn);
}
`;
