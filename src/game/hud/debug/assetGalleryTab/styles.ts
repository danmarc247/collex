export function ensureGalleryStyles(): void {
  if (document.getElementById('dbgx-ag-style')) return;
  const style = document.createElement('style');
  style.id = 'dbgx-ag-style';
  style.textContent = `
.hud .dbgx-ag-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.hud .dbgx-ag-pill {
  background: #000000;
  color: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.28);
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.1em;
  padding: 4px 8px;
  cursor: pointer;
}
.hud .dbgx-ag-pill:hover {
  border-color: #ffffff;
  color: #ffffff;
}
.hud .dbgx-ag-pill.active {
  background: #ffffff;
  color: #000000;
  border-color: #ffffff;
}
.hud .dbgx-ag-pill:focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 1px;
}
.hud .dbgx-ag-summary,
.hud [data-testid='dbg-asset-gallery'] .dbg-group-title,
.hud [data-testid='dbg-asset-gallery'] .dbgx-search,
.hud [data-testid='dbg-asset-gallery'] .dbgx-empty {
  font-size: 12px;
}
.hud .dbgx-ag-telemetry {
  padding: 6px 10px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-left: 3px solid #18e0d0;
  background: rgba(255, 255, 255, 0.03);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  line-height: 1.4;
  letter-spacing: 0.08em;
  color: #f5f5f7;
}
.hud .dbgx-ag-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(238px, 1fr));
  gap: 8px;
}
.hud .dbgx-ag-card {
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hud .dbgx-ag-card:hover {
  border-color: rgba(255, 255, 255, 0.55);
}
.hud .dbgx-ag-card .dbgx-chip,
.hud .dbgx-ag-card .dbg-jump {
  font-size: 12px;
}
.hud .dbgx-ag-thumb-box {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  background: #000000;
  border: 1px solid rgba(255, 255, 255, 0.16);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.hud .dbgx-ag-dual-thumbs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.hud .dbgx-ag-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.hud .dbgx-ag-fallback {
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.08em;
  color: #8c8c94;
  padding: 6px;
  text-align: center;
}
.hud .dbgx-ag-accent-bar {
  height: 3px;
  width: 100%;
  background: #3a3d45;
}
.hud .dbgx-ag-title {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #f5f5f7;
  word-break: break-word;
}
.hud .dbgx-ag-meta {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.45;
  color: #8c8c94;
  word-break: break-word;
}
.hud .dbgx-ag-hexes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
}
`;
  document.head.append(style);
}
