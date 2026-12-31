import { stimStatus } from '../contracts/stim';
import type {
  EntropyPresentationBand,
  TerminalHitTarget,
  TerminalPresentation,
  TerminalTheme,
} from './types';

function bandAccent(band: EntropyPresentationBand, theme: TerminalTheme): string {
  switch (band) {
    case 'extreme':
      return theme.accentRed;
    case 'high':
    case 'moderate':
      return theme.accentAmber;
    case 'low':
      return theme.accentCyan;
  }
}

function drawCalibrationMarks(ctx: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  const m = 24;
  const len = 18;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  // Top-right
  ctx.moveTo(w - m - len, m);
  ctx.lineTo(w - m, m);
  ctx.lineTo(w - m, m + len);
  // Bottom-left
  ctx.moveTo(m, h - m - len);
  ctx.lineTo(m, h - m);
  ctx.lineTo(m + len, h - m);
  // Bottom-right
  ctx.moveTo(w - m - len, h - m);
  ctx.lineTo(w - m, h - m);
  ctx.lineTo(w - m, h - m - len);
  ctx.stroke();
}

function drawRule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
}

function drawKvRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
  valueX: number,
  theme: TerminalTheme,
  valueColor?: string,
): void {
  ctx.font = `600 24px ${theme.fontMono}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(label, x, y);
  ctx.font = `700 26px ${theme.fontMono}`;
  ctx.fillStyle = valueColor ?? theme.textPrimary;
  ctx.fillText(value, valueX, y);
}

/**
 * Renders the Outpost-04 Compliance Terminal onto a 2D canvas and returns UV hit targets
 * (v=1 at top, v=0 at bottom to match Three.js `PlaneGeometry` UV convention).
 */
export function renderTerminalCanvas(
  ctx: CanvasRenderingContext2D,
  presentation: TerminalPresentation,
  theme: TerminalTheme,
  width: number,
  height: number,
): TerminalHitTarget[] {
  const hits: TerminalHitTarget[] = [];
  const { readModel, state, menu, entropyBand, narrativeFragment } = presentation;
  const accent = bandAccent(entropyBand, theme);

  // Base industrial near-black backdrop
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Inner recessed panel
  const pad = 34;
  ctx.fillStyle = theme.surface;
  ctx.fillRect(pad, pad, width - pad * 2, height - pad * 2);
  ctx.strokeStyle = state === 'active' ? accent : theme.border;
  ctx.lineWidth = state === 'active' ? 3 : 2;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  drawCalibrationMarks(ctx, width, height, state === 'idle' ? theme.border : accent);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Header strip
  const left = 64;
  const right = width - 64;
  ctx.font = `700 28px ${theme.fontMono}`;
  ctx.fillStyle = theme.textPrimary;
  ctx.fillText('OUTPOST-04', left, 82);

  ctx.textAlign = 'right';
  ctx.font = `600 22px ${theme.fontMono}`;
  ctx.fillStyle = accent;
  ctx.fillText('COMPLIANCE AUTHORITY', right, 82);
  ctx.textAlign = 'left';

  drawRule(ctx, left, 112, right - left, theme.border);

  // State A — Idle / State B — Proximity
  if (state === 'idle' || state === 'proximity') {
    ctx.textAlign = 'center';
    const cx = width * 0.5;
    ctx.font = `700 38px ${theme.fontMono}`;
    ctx.fillStyle = state === 'proximity' ? accent : theme.textPrimary;
    ctx.fillText('SYSTEM ONLINE', cx, height * 0.42);

    ctx.font = `600 24px ${theme.fontMono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(
      state === 'proximity' ? 'OPERATIVE DETECTED // UNIT K-04' : 'AWAITING OPERATIVE',
      cx,
      height * 0.52,
    );

    if (state === 'proximity') {
      const btnW = 540;
      const btnH = 62;
      const bx = cx - btnW * 0.5;
      const by = height * 0.64;
      ctx.fillStyle = 'rgba(24, 224, 208, 0.14)';
      ctx.fillRect(bx, by, btnW, btnH);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, btnW, btnH);

      ctx.font = `700 22px ${theme.fontMono}`;
      ctx.fillStyle = theme.textPrimary;
      ctx.fillText(presentation.interactPrompt, cx, by + btnH * 0.5);
    }

    ctx.textAlign = 'left';
    return hits;
  }

  // State C & D — Active views
  if (menu === 'root') {
    const valX = 360;
    drawKvRow(ctx, 'OPERATIVE', readModel.operativeId, left, 162, valX, theme);
    drawKvRow(
      ctx,
      'CLEARANCE',
      `LEVEL ${String(readModel.clearanceLevel).padStart(2, '0')}`,
      left,
      204,
      valX,
      theme,
    );
    drawKvRow(
      ctx,
      'INTEGRITY',
      `${readModel.integrity} / ${readModel.integrityMax}`,
      left,
      246,
      valX,
      theme,
      readModel.integrity < readModel.integrityMax * 0.4 ? theme.accentRed : theme.textPrimary,
    );
    drawKvRow(ctx, 'COMPLIANCE', `${readModel.compliance}%`, left, 304, valX, theme, theme.accentCyan);
    drawKvRow(
      ctx,
      'ENTROPY',
      `${String(readModel.entropy).padStart(2, '0')}%`,
      left,
      346,
      valX,
      theme,
      readModel.entropy >= 55
        ? theme.accentRed
        : readModel.entropy >= 25
          ? theme.accentAmber
          : theme.textPrimary,
    );

    drawRule(ctx, left, 388, right - left, theme.border);
    drawMenuItems(ctx, presentation, theme, left, 434, right - left, width, height, accent, hits);
  } else if (menu === 'operational_record') {
    ctx.font = `700 26px ${theme.fontMono}`;
    ctx.fillStyle = accent;
    ctx.fillText('SUBMENU // OPERATIONAL RECORD', left, 154);

    const valX = 410;
    drawKvRow(
      ctx,
      'UNIT LEVEL',
      `LV ${readModel.clearanceLevel} (${readModel.xp}/${readModel.xpNext} XP)`,
      left,
      210,
      valX,
      theme,
    );
    drawKvRow(ctx, 'HOSTILES NEUTRALIZED', `${readModel.kills}`, left, 252, valX, theme);
    drawKvRow(ctx, 'ZONES CLEARED', `${readModel.sectorsCleared}`, left, 294, valX, theme);
    drawKvRow(ctx, 'RECORDED FAILURES', `${readModel.deaths}`, left, 336, valX, theme);
    drawKvRow(
      ctx,
      'COMPLIANCE / ENTROPY',
      `${readModel.compliance}% / ${readModel.entropy}%`,
      left,
      378,
      valX,
      theme,
      accent,
    );
    drawKvRow(
      ctx,
      'SCRIP / TAPE / REDACT',
      `${readModel.scrip} / ${readModel.tape} / ${readModel.redactions}`,
      left,
      420,
      valX,
      theme,
    );

    drawRule(ctx, left, 464, right - left, theme.border);
    drawMenuItems(ctx, presentation, theme, left, 514, right - left, width, height, accent, hits);
  } else if (menu === 'equipment_register') {
    ctx.font = `700 26px ${theme.fontMono}`;
    ctx.fillStyle = accent;
    ctx.fillText(
      `SUBMENU // EQUIPMENT REGISTER (${readModel.equipped.length} EQUIPPED · ${readModel.bagCount} BAG)`,
      left,
      154,
    );

    if (readModel.equipped.length === 0) {
      ctx.font = `600 24px ${theme.fontMono}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText('NO HARDWARE REGISTERED IN ACTIVE SLOTS.', left, 224);
    } else {
      let y = 206;
      for (const entry of readModel.equipped.slice(0, 6)) {
        ctx.font = `700 20px ${theme.fontMono}`;
        ctx.fillStyle = theme.textMuted;
        ctx.fillText(entry.slotLabel.padEnd(8, ' '), left, y);

        ctx.fillStyle = entry.tierHex;
        ctx.fillText(`[${entry.tierLabel}]`, left + 125, y);

        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(`${entry.name} (LV ${entry.itemLevel})`, left + 295, y, right - (left + 295) - 185);

        ctx.font = `500 18px ${theme.fontMono}`;
        ctx.fillStyle = theme.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(entry.summary, right, y, 175);
        ctx.textAlign = 'left';
        y += 42;
      }
    }

    drawRule(ctx, left, 468, right - left, theme.border);
    drawMenuItems(ctx, presentation, theme, left, 514, right - left, width, height, accent, hits);
  } else if (menu === 'sector_directives') {
    ctx.font = `700 26px ${theme.fontMono}`;
    ctx.fillStyle = accent;
    ctx.fillText('SUBMENU // SECTOR DIRECTIVES', left, 154);

    const valX = 360;
    drawKvRow(ctx, 'ACTIVE ASSIGNMENT', readModel.currentSectorLabel, left, 214, valX, theme);
    drawKvRow(
      ctx,
      'ZONES CLEARED',
      `${readModel.sectorsCleared} / 15 CAMPAIGN ZONES`,
      left,
      260,
      valX,
      theme,
    );
    drawKvRow(ctx, 'STIM', stimStatus(readModel.stimCooldown), left, 306, valX, theme);

    ctx.font = `600 22px ${theme.fontMono}`;
    ctx.fillStyle = theme.textPrimary;
    ctx.fillText('DIRECTIVE:', left, 366);
    ctx.font = `500 20px ${theme.fontMono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(readModel.objectiveSummary, left, 404);

    drawRule(ctx, left, 464, right - left, theme.border);
    drawMenuItems(ctx, presentation, theme, left, 514, right - left, width, height, accent, hits);
  }

  // Footer: narrative interference band (feature-flagged, never obscures gameplay data)
  if (narrativeFragment) {
    const footerY = height - 68;
    drawRule(ctx, left, footerY - 26, right - left, theme.border);
    ctx.font = `600 19px ${theme.fontMono}`;
    ctx.fillStyle =
      entropyBand === 'extreme'
        ? theme.accentRed
        : entropyBand === 'low'
          ? theme.textMuted
          : theme.accentAmber;
    ctx.fillText(`// ${narrativeFragment}`, left, footerY);
  }

  return hits;
}

function drawMenuItems(
  ctx: CanvasRenderingContext2D,
  presentation: TerminalPresentation,
  theme: TerminalTheme,
  x: number,
  startY: number,
  rowWidth: number,
  canvasW: number,
  canvasH: number,
  accent: string,
  hits: TerminalHitTarget[],
): void {
  const rowH = 52;
  const gap = 8;

  for (let i = 0; i < presentation.menuItems.length; i++) {
    const item = presentation.menuItems[i];
    if (!item) continue;
    const topY = startY + i * (rowH + gap);
    const isSelected = i === presentation.selectedIndex;
    const isHovered = i === presentation.hoveredIndex;

    if (isSelected || isHovered) {
      ctx.fillStyle = isSelected ? 'rgba(24, 224, 208, 0.16)' : 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x, topY, rowWidth, rowH);
      ctx.strokeStyle = isSelected ? accent : theme.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, topY, rowWidth, rowH);
    }

    ctx.font = `700 24px ${theme.fontMono}`;
    ctx.fillStyle = isSelected ? accent : theme.textPrimary;
    const prefix = isSelected ? '> ' : '  ';
    ctx.fillText(`${prefix}${item.label}`, x + 18, topY + rowH * 0.5);

    // Three.js PlaneGeometry UV has v=1 at top of canvas and v=0 at bottom
    const uMin = x / canvasW;
    const uMax = (x + rowWidth) / canvasW;
    const vMax = 1 - topY / canvasH;
    const vMin = 1 - (topY + rowH) / canvasH;
    hits.push(Object.freeze({ index: i, id: item.id, uMin, uMax, vMin, vMax }));
  }
}
