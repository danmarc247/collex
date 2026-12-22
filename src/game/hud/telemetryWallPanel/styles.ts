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
