/** Style sheet of the stash panel. */

export const STASH_PANEL_STYLE_TESTID = 'stash-panel-style';

export const STASH_PANEL_CSS = `
.stash-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 32;
  width: var(--dlg-xl);
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  gap: var(--sp-md);
  padding: var(--sp-lg);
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
  font-size: var(--fs-md);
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
  gap: var(--sp-md);
  padding-bottom: var(--sp-md);
  border-bottom: 1px solid #3a3d45;
  flex-wrap: wrap;
}
.stash-title-group {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2xs);
}
.stash-kicker {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #18e0d0;
}
.stash-title {
  margin: 0;
  font-size: var(--fs-xl);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.stash-header-right {
  display: flex;
  align-items: center;
  gap: var(--sp-md);
}
.stash-scrip {
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #ffb347;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-sm);
  font-weight: 700;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.stash-close-btn {
  min-height: calc(34 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #666a75;
  background: #0a0a0c;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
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
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #d6d8df;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
}
.stash-body {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(calc(280 * var(--ui-px)), 1fr);
  gap: var(--sp-lg);
}
@media (max-width: 860px) {
  .stash-body {
    grid-template-columns: 1fr;
  }
}
.stash-side {
  display: flex;
  flex-direction: column;
  gap: var(--sp-lg);
  min-width: 0;
}
.stash-section {
  display: flex;
  flex-direction: column;
  gap: var(--sp-md);
  padding: var(--sp-md);
  border: 1px solid #3a3d45;
  background: #0a0a0c;
}
.stash-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-sm);
  flex-wrap: wrap;
}
.stash-section-title {
  margin: 0;
  font-size: var(--fs-sm);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.stash-section-meta {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: #c2c4cc;
  font-variant-numeric: tabular-nums;
}
.stash-tabs {
  display: flex;
  gap: var(--sp-sm);
}
.stash-tab-btn {
  flex: 1 1 0;
  min-height: calc(34 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #4a4e58;
  background: #000000;
  color: #d6d8df;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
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
  gap: var(--sp-sm);
}
@media (max-width: 640px) {
  .stash-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.stash-bag-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-sm);
  max-height: 228px;
  overflow-y: auto;
}
.stash-bag-empty {
  margin: 0;
  font-size: var(--fs-xs);
  color: #c2c4cc;
}
.stash-panel [hidden] {
  display: none;
}
.stash-slot {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: stretch;
  gap: var(--sp-xs);
  min-height: calc(68 * var(--ui-px));
  padding: 0 var(--sp-sm) var(--sp-sm);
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
  width: calc(100% + var(--sp-lg));
  margin-left: calc(-1 * var(--sp-sm));
  height: 4px;
  background: #262830;
}
.stash-slot-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-xs);
}
.stash-slot-index {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: #b4b6be;
  font-variant-numeric: tabular-nums;
}
.stash-slot-tier-tag {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  color: #f5f5f7;
}
.stash-slot-name {
  font-size: var(--fs-xs);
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
  padding: 1px var(--sp-xs);
  border: 1px solid #ffb347;
  background: #2b1d07;
  color: #ffd799;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.stash-loadouts {
  display: flex;
  flex-direction: column;
  gap: var(--sp-sm);
}
.loadout-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-md);
  padding: var(--sp-md);
  border: 1px solid #3a3d45;
  background: #000000;
  flex-wrap: wrap;
}
.loadout-info {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2xs);
  min-width: 0;
  flex: 1 1 140px;
}
.loadout-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #18e0d0;
}
.loadout-name {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: #f5f5f7;
}
.loadout-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: #c2c4cc;
}
.loadout-actions {
  display: flex;
  align-items: center;
  gap: var(--sp-sm);
}
.stash-action-btn {
  min-height: calc(32 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #555966;
  background: #141418;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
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
  gap: var(--sp-md);
  padding: var(--sp-md);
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
  gap: var(--sp-md);
  padding: var(--sp-md);
  border: 1px solid #3a3d45;
  background: #000000;
  flex-wrap: wrap;
}
.quick-prep-meta {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2xs);
}
.quick-prep-service-title {
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.quick-prep-detail {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: #c2c4cc;
  font-variant-numeric: tabular-nums;
}
.quick-prep-btn,
.bulk-scrap-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sp-2xs);
  min-height: calc(44 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid #18e0d0;
  background: #082422;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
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
  font-size: var(--fs-xs);
  font-weight: 600;
  color: inherit;
}
`;
