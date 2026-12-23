/** Style sheet of the gauge and the checklist. */

export const STYLE_TESTID = 'sector-clearance-hud-style';

export const SECTOR_CLEARANCE_HUD_CSS = `
.sector-clearance-hud {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 24;
  width: min(340px, 100%, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 10px 8px;
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-subtle);
  border-top: 2px solid var(--ui-accent-primary);
  border-radius: 0;
  pointer-events: none;
  user-select: none;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.3;
  -webkit-font-smoothing: antialiased;
}
@media (max-height: 440px) {
  .sector-clearance-hud {
    gap: 2px;
    padding-block: 3px;
  }
}
.sector-clearance-hud[hidden],
.sector1-overview[hidden] {
  display: none !important;
}
.sector-clearance-hud *,
.sector-clearance-hud *::before,
.sector-clearance-hud *::after,
.sector1-overview *,
.sector1-overview *::before,
.sector1-overview *::after {
  box-sizing: border-box;
}
.sector-clearance-hud.is-cleanup {
  border-top-color: var(--ui-accent-warn);
}
.sector-clearance-hud.is-telegraphing {
  border-top-color: var(--ui-danger-fill);
  border-color: var(--ui-danger-line);
}
.sector-clearance-hud.is-exit-unlocked {
  border-top-color: var(--ui-accent-primary);
}
.sc-bar-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.sc-floor-descent {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--ui-border-faint);
}
.sc-floor-descent[hidden],
.sc-descent-pill[hidden],
.sc-extraction-pill[hidden],
.sc-floor-banner[hidden],
.sc-bar-group[hidden],
.sc-straggler-badge[hidden],
.sc-telegraph-banner[hidden],
.sc-exit-badge[hidden] {
  display: none !important;
}
.sc-floor-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.sc-floor-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  background: var(--ui-surface-elevated);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-subtle);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-floor-descent.is-final-floor .sc-floor-badge {
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
  border-color: var(--ui-danger-soft);
}
.sc-descent-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
  border: 1px solid var(--ui-accent-primary);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sc-extraction-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  background: var(--ui-accent-warn);
  color: var(--ui-on-accent);
  border: 1px solid var(--ui-accent-primary);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sc-floor-banner {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.sc-bar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.sc-clearance-label {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.sc-remaining-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.sc-track {
  width: 100%;
  height: 8px;
  padding: 1px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
}
.sc-fill {
  height: 100%;
  width: 0%;
  background: repeating-linear-gradient(90deg, var(--ui-accent-primary) 0 8px, var(--ui-primary-line) 8px 10px);
  transition: width 120ms linear;
}
.sector-clearance-hud.is-cleanup .sc-fill {
  background: repeating-linear-gradient(90deg, var(--ui-accent-warn) 0 8px, var(--ui-warn-line) 8px 10px);
}
/* No box of its own: hidden badges must not leave an empty row. */
.sc-badges {
  display: contents;
}
.sc-straggler-badge {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 3px 8px;
  background: var(--ui-accent-warn);
  color: var(--ui-on-accent);
  border: 1px solid var(--ui-accent-warn);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-telegraph-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 8px;
  text-align: left;
  background: var(--ui-danger-line);
  color: var(--ui-ink);
  border: 1px solid var(--ui-danger-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-telegraph-countdown {
  padding: 2px 8px;
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-danger-soft);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.sc-exit-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
  border: 1px solid var(--ui-accent-primary);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sector1-overview {
  width: min(440px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-subtle);
  border-top: 2px solid var(--ui-ink);
  border-radius: 0;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.35;
  -webkit-font-smoothing: antialiased;
}
.s1o-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ui-border-faint);
}
.s1o-kicker {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
}
.s1o-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.s1o-zone-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.s1o-zone-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-faint);
}
.s1o-zone-row.is-cleared {
  border-color: var(--ui-primary-line);
}
.s1o-zone-row.is-in-progress {
  border-color: var(--ui-warn-line);
}
.s1o-zone-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink);
}
.s1o-zone-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border: 1px solid var(--ui-border-mid);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.s1o-zone-row.is-cleared .s1o-zone-badge {
  background: var(--ui-accent-primary);
  border-color: var(--ui-accent-primary);
  color: var(--ui-on-accent);
}
.s1o-zone-row.is-in-progress .s1o-zone-badge {
  background: var(--ui-accent-warn);
  border-color: var(--ui-accent-warn);
  color: var(--ui-on-accent);
}
.s1o-outpost-gate {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
  border: 1px solid var(--ui-danger-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.4;
}
.s1o-outpost-gate.is-awaiting-exit-lore {
  background: var(--ui-warn-deep);
  color: var(--ui-accent-warn);
  border: 1px solid var(--ui-accent-warn);
  border-left: 3px solid var(--ui-accent-primary);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
}
.s1o-outpost-gate.is-awaiting-exit-lore .s1o-outpost-remaining {
  color: var(--ui-accent-primary);
}
.s1o-outpost-gate.is-unlocked {
  background: var(--ui-accent-primary);
  color: var(--ui-on-accent);
  border-color: var(--ui-accent-primary);
}
.s1o-outpost-status {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.s1o-outpost-remaining {
  font-size: 12px;
  letter-spacing: 0.04em;
}
@media (prefers-reduced-motion: reduce) {
  .sc-fill {
    transition: none;
  }
}
`;
