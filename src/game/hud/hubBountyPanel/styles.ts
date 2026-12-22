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
.hub-bounty-panel .hub-bounty-notice {
  margin: 0;
  padding: 6px 10px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #d6d8df;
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
  border: 1px solid #3a3d45;
  border-left: 3px solid #60a5fa;
  background: #000000;
  color: #f5f5f7;
  text-align: left;
  cursor: pointer;
  border-radius: 0;
  font-size: 13px;
}
.hub-bounty-wing-btn:hover:not([aria-disabled="true"]) {
  border-color: #18e0d0;
  background: #091818;
}
.hub-bounty-wing-btn[aria-disabled="true"] {
  border-color: #2b2d34;
  border-left-color: #3a3d45;
  background: #070709;
  color: #a8aab3;
  cursor: not-allowed;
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
