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
