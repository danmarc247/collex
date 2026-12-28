/** Style sheet of the gauge. */

export const STYLE_TESTID = 'sector-clearance-hud-style';

// The first repeating gradient at nonzero width can stall GPU raster for over 100 ms.
// One solid separator every 10 px covers the full 340 px gauge, clipped by the fill.
const separators = Array.from({ length: 33 }, (_, i) => `${(i + 1) * 10}px 0 currentColor`).join(', ');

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
.sector-clearance-hud[hidden] {
  display: none !important;
}
.sector-clearance-hud *,
.sector-clearance-hud *::before,
.sector-clearance-hud *::after {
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
  position: relative;
  overflow: hidden;
  background: var(--ui-accent-primary);
  color: var(--ui-primary-line);
  transition: width 120ms linear;
}
.sc-fill::after {
  content: "";
  position: absolute;
  inset: 0 auto 0 8px;
  width: 2px;
  background: currentColor;
  box-shadow: ${separators};
}
.sector-clearance-hud.is-cleanup .sc-fill {
  background: var(--ui-accent-warn);
  color: var(--ui-warn-line);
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

.hud.reduced-motion .sc-fill {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .sc-fill {
    transition: none;
  }
}
`;
