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
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  border-top: 2px solid #18e0d0;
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
  border-top-color: #ffb347;
}
.sector-clearance-hud.is-telegraphing {
  border-top-color: #ff2442;
  border-color: #7a1929;
}
.sector-clearance-hud.is-exit-unlocked {
  border-top-color: #18e0d0;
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
  border-bottom: 1px solid #2b2e36;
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
  background: #0a0a0c;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-floor-descent.is-final-floor .sc-floor-badge {
  background: #1a070b;
  color: #ffd6dc;
  border-color: #ff4d67;
}
.sc-descent-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  background: #18e0d0;
  color: #000000;
  border: 1px solid #18e0d0;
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
  background: #ffb347;
  color: #000000;
  border: 1px solid #18e0d0;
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
  color: #c4c7d0;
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
  color: #f5f5f7;
}
.sc-remaining-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c4c7d0;
}
.sc-track {
  width: 100%;
  height: 8px;
  padding: 1px;
  background: #000000;
  border: 1px solid #3a3d45;
}
.sc-fill {
  height: 100%;
  width: 0%;
  background: repeating-linear-gradient(90deg, #18e0d0 0 8px, #0d9488 8px 10px);
  transition: width 120ms linear;
}
.sector-clearance-hud.is-cleanup .sc-fill {
  background: repeating-linear-gradient(90deg, #ffb347 0 8px, #c47d1a 8px 10px);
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
  background: #ffb347;
  color: #000000;
  border: 1px solid #ffb347;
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
  background: #8c0d20;
  color: #ffffff;
  border: 1px solid #ff4d67;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sc-telegraph-countdown {
  padding: 2px 8px;
  background: #000000;
  color: #ffffff;
  border: 1px solid #ff4d67;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.sc-exit-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  background: #18e0d0;
  color: #000000;
  border: 1px solid #18e0d0;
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
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  border-top: 2px solid #f5f5f7;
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
  border-bottom: 1px solid #2b2e36;
}
.s1o-kicker {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #c4c7d0;
}
.s1o-summary {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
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
  background: #0a0a0c;
  border: 1px solid #2b2e36;
}
.s1o-zone-row.is-cleared {
  border-color: #157f77;
}
.s1o-zone-row.is-in-progress {
  border-color: #9e6b1e;
}
.s1o-zone-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.s1o-zone-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border: 1px solid #4a4e59;
  background: #141418;
  color: #d4d6de;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.s1o-zone-row.is-cleared .s1o-zone-badge {
  background: #18e0d0;
  border-color: #18e0d0;
  color: #000000;
}
.s1o-zone-row.is-in-progress .s1o-zone-badge {
  background: #ffb347;
  border-color: #ffb347;
  color: #000000;
}
.s1o-outpost-gate {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: #3a0710;
  color: #ffd6dc;
  border: 1px solid #ff4d67;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.4;
}
.s1o-outpost-gate.is-awaiting-exit-lore {
  background: #141108;
  color: #ffb347;
  border: 1px solid #ffb347;
  border-left: 3px solid #18e0d0;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
}
.s1o-outpost-gate.is-awaiting-exit-lore .s1o-outpost-remaining {
  color: #18e0d0;
}
.s1o-outpost-gate.is-unlocked {
  background: #18e0d0;
  color: #000000;
  border-color: #18e0d0;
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
