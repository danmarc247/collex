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
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-mid);
  border-top: 2px solid var(--ui-accent-primary);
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
  outline: 2px solid var(--ui-accent-primary);
  outline-offset: 2px;
}
.stash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-md);
  padding-bottom: var(--sp-md);
  border-bottom: 1px solid var(--ui-border-subtle);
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
  color: var(--ui-accent-primary);
}
.stash-title {
  margin: 0;
  font-size: var(--fs-xl);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.stash-header-right {
  display: flex;
  align-items: center;
  gap: var(--sp-md);
}
.stash-scrip {
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-accent-warn);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-sm);
  font-weight: 700;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.stash-close-btn {
  min-height: calc(34 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid var(--ui-border-strong);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-close-btn:hover {
  border-color: var(--ui-ink);
  background: var(--ui-surface-raised);
}
.stash-status-line {
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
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
  color: var(--ui-ink);
}
.stash-section-meta {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-base);
  color: var(--ui-ink-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-tab-btn:hover {
  border-color: var(--ui-accent-primary);
  color: var(--ui-ink);
}
.stash-tab-btn.is-active {
  border-color: var(--ui-ink);
  background: var(--ui-ink);
  color: var(--ui-on-accent);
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
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-raised);
  color: var(--ui-ink);
  text-align: left;
  cursor: pointer;
}
.stash-slot:hover:not([disabled]) {
  border-color: var(--ui-accent-primary);
  background: var(--ui-surface-raised);
}
.stash-slot.is-empty {
  border-color: var(--ui-border-faint);
  background: var(--ui-surface-base);
  color: var(--ui-ink-soft);
  cursor: default;
}
.stash-slot-tier-bar {
  display: block;
  width: calc(100% + var(--sp-lg));
  margin-left: calc(-1 * var(--sp-sm));
  height: 4px;
  background: var(--ui-border-faint);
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
  color: var(--ui-ink-soft);
  font-variant-numeric: tabular-nums;
}
.stash-slot-tier-tag {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  color: var(--ui-ink);
}
.stash-slot-name {
  font-size: var(--fs-xs);
  font-weight: 600;
  line-height: 1.25;
  color: var(--ui-ink);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}
.stash-slot.is-empty .stash-slot-name {
  color: var(--ui-ink-soft);
  font-weight: 500;
}
.stash-slot-lock {
  display: inline-block;
  align-self: flex-start;
  padding: 1px var(--sp-xs);
  border: 1px solid var(--ui-accent-warn);
  background: var(--ui-warn-deep);
  color: var(--ui-warn-ink);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-base);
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
  color: var(--ui-accent-primary);
}
.loadout-name {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--ui-ink);
}
.loadout-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: var(--ui-ink-soft);
}
.loadout-actions {
  display: flex;
  align-items: center;
  gap: var(--sp-sm);
}
.stash-action-btn {
  min-height: calc(32 * var(--ui-px));
  padding: var(--sp-sm) var(--sp-md);
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-raised);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.stash-action-btn:hover:not([aria-disabled="true"]) {
  border-color: var(--ui-accent-primary);
  background: var(--ui-border-faint);
}
.stash-action-btn[aria-disabled="true"] {
  border-color: var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-soft);
  cursor: not-allowed;
}
.quick-prep-bar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-md);
  padding: var(--sp-md);
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-base);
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
  color: var(--ui-ink);
}
.quick-prep-detail {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  color: var(--ui-ink-soft);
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
  border: 1px solid var(--ui-accent-primary);
  background: var(--ui-primary-deep);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.quick-prep-btn:hover:not([aria-disabled="true"]),
.bulk-scrap-btn:hover:not([aria-disabled="true"]) {
  background: var(--ui-primary-deep);
}
.quick-prep-btn.is-unaffordable,
.quick-prep-btn[aria-disabled="true"] {
  border-color: var(--ui-danger-soft);
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
  cursor: not-allowed;
}
.bulk-scrap-btn {
  border-color: var(--ui-accent-warn);
  background: var(--ui-warn-deep);
}
.bulk-scrap-btn:hover:not([aria-disabled="true"]) {
  background: var(--ui-warn-deep);
}
.bulk-scrap-btn[aria-disabled="true"] {
  border-color: var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-soft);
  cursor: not-allowed;
}
.bulk-scrap-btn.is-armed {
  border-color: var(--ui-danger-soft);
  background: var(--ui-danger-deep);
}
.service-subtext {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: inherit;
}
`;
