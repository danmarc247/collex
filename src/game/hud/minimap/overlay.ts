/** North-up tactical map, panel and transparent modes. Static map and live markers redraw separately. */
import { createViewportCache } from '../../../engine/viewportCache';
import { hexToWorld } from '../../../sim/core';
import { h, setAttr, setText } from '../dom';
import type { HudState } from '../state';
import type { MinimapFeed } from './data';

import { drawFogIcon, drawGuidedHalo } from './fogIcon';
import {
  fitScale,
  GEOMETRY,
  mapCentre,
  type OverlayView,
  openingZoom,
  overlaySize,
  panBy,
  pixelToWorld,
  snapToHex,
  stepZoom,
  viewToPixel,
  zoomAbout,
  zoomText,
} from './geometry';
import { dotIcon, drawIcon, drawMarkerShape, drawPin, iconColorFor } from './icons';
import { updateMapButtons } from './mapButton';
import { drawMapGlyph } from './mapGlyph';
import { collectProviderMarkers } from './registry';
import { drawRoute } from './routeLine';
import { drawScaleBar } from './scaleBar';
import { shownUnderFog } from './staticLayer';

export type OverlayMode = 'panel' | 'transparent';

export type { OverlayDeps } from './overlayControls';
export interface OverlayInput {
  s: HudState;
  feed: MinimapFeed;
  trail: { xs: readonly number[]; zs: readonly number[] };
  pulse: number;
}

import { HOSTILES, type OverlayDeps, overlayControls } from './overlayControls';
import { bindOverlayPad, handleOverlayCanvasKey } from './overlayPad';

export function createOverlay(deps: OverlayDeps) {
  const { fog } = deps;
  const {
    mapCanvas,
    liveCanvas,
    zoomLabel,
    modeToggle,
    close,
    atlas,
    sectorEl,
    clearanceEl,
    readout,
    legend,
    hiddenCategories,
    routeStatus,
    travel,
    key,
    head,
    stack,
    side,
    getTokens,
    syncLegend,
    toggleCategory,
  } = overlayControls(deps, zoomBy, toggleMode, () => {
    filterRev++;
    redraw(true);
  });
  const el = h(
    'div',
    {
      class: 'minimap-overlay',
      hidden: true,
      role: 'region',
      'aria-label': 'Tactical map',
      'data-testid': 'minimap-overlay',
      'data-mode': 'panel',
    },
    head,
    h('div', { class: 'mmo-body' }, stack, side),
  );

  let open = false;
  let mode: OverlayMode = 'panel';
  let size = 480;
  let dpr = 1;
  let zoom: number = GEOMETRY.zoomStart;
  let view: OverlayView = { cx: 0, cz: 0, ppm: 1, size };
  let mapKey = '';
  let mapW = 1;
  let mapH = 1;
  let last: OverlayInput | null = null;
  let filterRev = 0;
  const mapRedraws = { count: 0, ms: 0 };
  const liveRedraws = { count: 0, ms: 0 };
  const p = { x: 0, y: 0 };
  const wpt = { x: 0, z: 0 };

  function setMode(next: OverlayMode): void {
    if (next === mode) return;
    mode = next;
    setAttr(el, 'data-mode', mode);
    el.className = mode === 'transparent' ? 'minimap-overlay is-transparent' : 'minimap-overlay';
    setText(modeToggle, mode === 'transparent' ? 'PANEL' : 'OVERLAY');
    setAttr(modeToggle, 'aria-pressed', mode === 'transparent' ? 'true' : 'false');
    redraw(true);
  }

  function toggleMode(): void {
    setMode(mode === 'panel' ? 'transparent' : 'panel');
  }

  const ppmFor = (i: number) => fitScale(size, mapW, mapH) * (GEOMETRY.zoomSteps[i] as number);

  function resize(): void {
    size = overlaySize(window.innerWidth, window.innerHeight);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    for (const c of [mapCanvas, liveCanvas]) {
      c.width = Math.round(size * dpr);
      c.height = Math.round(size * dpr);
      c.style.width = `${size}px`;
      c.style.height = `${size}px`;
    }
    const keepZoom = view.ppm > 0 ? zoom : 0;
    view = { ...view, size, ppm: ppmFor(keepZoom) };
    viewportCache.invalidate();
  }

  function centreOnPlayer(s: HudState): void {
    view = { ...view, ...mapCentre(zoom, s.me, mapW, mapH) };
  }

  function zoomBy(delta: number, px = size / 2, py = size / 2): void {
    const next = stepZoom(zoom, delta);
    if (next === zoom) return;
    zoom = next;
    view = zoomAbout(view, ppmFor(zoom), px, py);
    setText(zoomLabel, zoomText(zoom));
    redraw(true);
  }

  /** Sets, moves or (same hex) clears the custom waypoint at a world point. Returns what happened. */
  function placeAt(x: number, z: number): 'set' | 'cleared' | 'none' {
    const c = snapToHex(x, z);
    if (!fog.isRevealed(c.col, c.row) || !fog.isFloor(c.col, c.row)) return 'none';
    const cur = deps.getWaypoint();
    if (cur && cur.col === c.col && cur.row === c.row) {
      deps.setWaypoint(null);
      return 'cleared';
    }
    deps.setWaypoint({ ...c, source: 'custom', label: 'WAYPOINT' });
    return 'set';
  }

  const viewportCache = createViewportCache(liveCanvas);
  const localXY = (e: { clientX: number; clientY: number }) => {
    const r = viewportCache.read();
    return {
      x: ((e.clientX - r.left) * size) / Math.max(1, r.width),
      y: ((e.clientY - r.top) * size) / Math.max(1, r.height),
    };
  };

  // Pointer: click sets a waypoint, drag pans.
  let down: { x: number; y: number; id: number } | null = null;
  let dragging = false;
  liveCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const q = localXY(e);
    down = { x: q.x, y: q.y, id: e.pointerId };
    dragging = false;
    try {
      liveCanvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic or already released pointers cannot be captured; dragging still works inside.
    }
    e.preventDefault();
    liveCanvas.focus({ preventScroll: true });
  });
  liveCanvas.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const q = localXY(e);
    if (!dragging && Math.hypot(q.x - down.x, q.y - down.y) > GEOMETRY.clickSlop) dragging = true;
    if (dragging) {
      view = panBy(view, q.x - down.x, q.y - down.y);
      down = { ...down, x: q.x, y: q.y };
      redraw(true);
    }
  });
  const endPointer = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const q = localXY(e);
    if (!dragging && Math.hypot(q.x - down.x, q.y - down.y) <= GEOMETRY.clickSlop) {
      const w = pixelToWorld(view, q.x, q.y);
      placeAt(w.x, w.z);
      redraw(false);
    }
    down = null;
    dragging = false;
  };
  liveCanvas.addEventListener('pointerup', endPointer);
  liveCanvas.addEventListener('pointercancel', () => {
    down = null;
    dragging = false;
  });
  liveCanvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (e.deltaY === 0) return;
      const q = localXY(e);
      zoomBy(e.deltaY < 0 ? 1 : -1, q.x, q.y);
    },
    { passive: false },
  );
  const padCtx = {
    el,
    liveCanvas,
    travelBtn: travel,
    size: () => size,
    pan: (dx: number, dy: number) => {
      view = panBy(view, dx, dy);
    },
    zoomBy: (delta: number) => zoomBy(delta),
    recentre: () => {
      if (last) centreOnPlayer(last.s);
    },
    placeAtCenter: () => void placeAt(view.cx, view.cz),
    clearWaypoint: () => deps.setWaypoint(null),
    redraw,
    onClose: () => deps.onClose(),
  };
  const unregisterPad = bindOverlayPad(padCtx);
  liveCanvas.addEventListener('keydown', (e) => {
    if (!handleOverlayCanvasKey(e, padCtx)) return;
    // Keep arrows and WASD from also moving the player while the map has focus.
    e.preventDefault();
    e.stopPropagation();
  });

  function updateHeader(s: HudState, feed: MinimapFeed): void {
    updateMapButtons(close, atlas, s.settings);
    key.update(s.depth);
    const place = s.place?.trim();
    setText(sectorEl, place ? place.toUpperCase() : '[ TACTICAL MAP ]');
    if (s.sectorClearance) {
      const pct = Math.max(0, Math.min(100, Math.round(s.sectorClearance.clearancePct)));
      const suffix = s.sectorClearance.exitGateUnlocked ? ' · EXIT OPEN' : '';
      setText(clearanceEl, `CLEARANCE ${pct}%${suffix}`);
    } else {
      const v = fog.visits.count(feed.rooms);
      setText(clearanceEl, `ROOMS ${v.visited}/${v.total}`);
    }
  }

  function drawMap(): void {
    const g = mapCanvas.getContext('2d');
    if (!g) return;
    const t0 = performance.now();
    const tokens = getTokens();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    if (mode === 'panel') {
      // Never-seen fog is pure black in full panel mode.
      g.fillStyle = tokens.discBg;
      g.fillRect(0, 0, size, size);
    }
    if (fog.canvas) {
      const k = view.ppm / fog.ppm;
      g.save();
      if (mode === 'transparent') g.globalAlpha = tokens.overlayAlpha;
      g.setTransform(
        dpr * k,
        0,
        0,
        dpr * k,
        dpr * (size / 2 - view.cx * view.ppm),
        dpr * (size / 2 - view.cz * view.ppm),
      );
      g.imageSmoothingEnabled = true;
      g.drawImage(fog.canvas, 0, 0);
      if (fog.viewCanvas) g.drawImage(fog.viewCanvas, 0, 0);
      g.restore();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (last && !hiddenCategories.has('anchor')) {
      for (const room of last.feed.rooms) {
        if (!room.anchor && room.kind !== 'anchor') continue;
        const col = room.x + Math.floor(room.w / 2);
        const row = room.y + Math.floor(room.h / 2);
        if (!fog.isRevealed(col, row)) continue;
        hexToWorld(col, row, wpt);
        viewToPixel(view, wpt.x, wpt.z, p);
        drawIcon(g, 'anchor', p.x, p.y, 1.2, iconColorFor('anchor', tokens));
      }
    }
    // Hairline frame, north letter, scale bar.
    g.strokeStyle = mode === 'transparent' ? 'rgba(255,255,255,0.28)' : tokens.panelBorder;
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, size - 1, size - 1);
    const text = last ? Math.max(0.75, Math.min(2, last.s.settings.textScale)) : 1;
    g.font = `${Math.max(12, Math.round(9 * text))}px "IBM Plex Mono", monospace`;
    g.textBaseline = 'top';
    g.textAlign = 'center';
    g.fillStyle = tokens.north;
    g.fillText('N', size / 2, 6);
    drawScaleBar(g, view.ppm, size);
    mapRedraws.count++;
    mapRedraws.ms += performance.now() - t0;
  }

  function drawLive(inp: OverlayInput): void {
    const g = liveCanvas.getContext('2d');
    if (!g) return;
    const t0 = performance.now();
    const { s, feed, trail } = inp;
    const tokens = getTokens();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const inView = (x: number, y: number) => x >= -8 && y >= -8 && x <= size + 8 && y <= size + 8;
    // Trail.
    const n = trail.xs.length;
    if (n > 0) {
      viewToPixel(view, s.me.x, s.me.z, p);
      let px = p.x;
      let py = p.y;
      g.lineWidth = 1;
      for (let i = n - 1; i >= 0; i--) {
        viewToPixel(view, trail.xs[i] as number, trail.zs[i] as number, p);
        g.strokeStyle = `rgba(255,255,255,${(0.7 * ((i + 1) / n)).toFixed(3)})`;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(p.x, p.y);
        g.stroke();
        px = p.x;
        py = p.y;
      }
    }
    if (!hiddenCategories.has('crate')) {
      for (const c of feed.crates) {
        viewToPixel(view, c.x, c.z, p);
        if (inView(p.x, p.y) && shownUnderFog(fog, 'crate', c.x, c.z))
          drawFogIcon(g, fog, 'crate', c, p.x, p.y, 1, tokens);
      }
    }
    for (const d of s.dots) {
      if (d.kind === 'drop' && (d.tier ?? 0) < 5) continue;
      const kind = dotIcon(d);
      if (HOSTILES.has(d.kind) || hiddenCategories.has(kind)) continue;
      viewToPixel(view, d.x, d.z, p);
      if (inView(p.x, p.y) && (d.guided || shownUnderFog(fog, d.kind, d.x, d.z))) {
        if (d.guided) drawGuidedHalo(g, p.x, p.y, inp.pulse, tokens);
        drawFogIcon(g, fog, kind, d, p.x, p.y, 1.15, tokens, d.guided ? true : undefined);
        if (d.unread) drawPin(g, p.x, p.y, tokens);
      }
    }
    // Registered external provider markers (fog-filtered and category-filtered).
    const providerMarkers = deps.getProviderMarkers
      ? deps.getProviderMarkers(s, hiddenCategories)
      : collectProviderMarkers(
          { scene: s.scene, depth: s.depth, me: s.me, decay: s.decay },
          fog,
          hiddenCategories,
        );
    for (const m of providerMarkers) {
      if (HOSTILES.has(m.category)) continue;
      viewToPixel(view, m.x, m.z, p);
      if (!inView(p.x, p.y)) continue;
      const k = m.pulse ? 1.15 + 0.15 * inp.pulse : 1.15;
      drawMarkerShape(g, m.shape ?? 'diamond', p.x, p.y, k, m.color ?? tokens.waypoint);
    }

    const wp = deps.getWaypoint();
    const route = deps.getRoute?.();
    travel.disabled = !wp || !route?.length;
    const unreachable = !!wp && !hiddenCategories.has('waypoint') && route?.length === 0;
    if (unreachable && !routeStatus.parentNode) legend.append(routeStatus);
    if (!unreachable) routeStatus.remove();
    setText(routeStatus, unreachable ? 'NO ROUTE' : '');
    if (wp && !hiddenCategories.has('waypoint')) {
      if (route)
        drawRoute(
          g,
          route,
          fog,
          (x, z) => viewToPixel(view, x, z),
          tokens.waypoint,
          s.settings.reducedMotion,
        );
      viewToPixel(view, wp.x, wp.z, p);
      g.fillStyle = tokens.waypointGlow;
      g.beginPath();
      g.arc(p.x, p.y, 9 + 2.5 * inp.pulse, 0, Math.PI * 2);
      g.fill();
      drawIcon(g, 'waypoint', p.x, p.y, 1.4 + 0.2 * inp.pulse, tokens.waypoint);
    }
    viewToPixel(view, s.me.x, s.me.z, p);
    drawMapGlyph(g, 'player', p.x, p.y, 16, tokens.neutral, s.me.angle + Math.PI / 2);
    // Keyboard cursor: centre crosshair while focused.
    if (document.activeElement === liveCanvas) {
      g.strokeStyle = tokens.waypoint;
      g.beginPath();
      g.moveTo(size / 2 - 6, size / 2);
      g.lineTo(size / 2 + 6, size / 2);
      g.moveTo(size / 2, size / 2 - 6);
      g.lineTo(size / 2, size / 2 + 6);
      g.stroke();
    }
    liveRedraws.count++;
    liveRedraws.ms += performance.now() - t0;
  }

  function redraw(mapToo: boolean): void {
    if (!open || !last) return;
    const key = `${fog.rev}|${zoom}|${mode}|${filterRev}|${view.cx.toFixed(3)}|${view.cz.toFixed(3)}|${size}|${dpr}|${last.s.settings.textScale}`;
    if (mapToo || key !== mapKey) {
      mapKey = key;
      drawMap();
    }
    drawLive(last);
  }

  liveCanvas.addEventListener('focus', () => redraw(false));
  liveCanvas.addEventListener('blur', () => redraw(false));

  return {
    el,
    canvas: liveCanvas,
    stats: () => ({ map: { ...mapRedraws }, live: { ...liveRedraws }, size, zoom: zoom + 1 }),
    view: () => view,
    isOpen: () => open,
    mode: () => mode,
    setMode,
    toggleMode,
    hiddenCategories: (): ReadonlySet<string> => hiddenCategories,
    toggleCategory,
    syncLegend,
    zoomBy,
    placeAt,
    /** A new place: the map opens at its own first step again, an outpost whole. */
    setMapBounds(worldW: number, worldH: number, outpost = false) {
      mapW = Math.max(1, worldW);
      mapH = Math.max(1, worldH);
      zoom = openingZoom(outpost);
      setText(zoomLabel, zoomText(zoom));
      view = { ...view, ppm: ppmFor(zoom) };
    },
    setOpen(next: boolean, inp: OverlayInput | null) {
      if (next === open) return;
      open = next;
      el.hidden = !open;
      if (open) {
        viewportCache.invalidate();
        syncLegend();
      }
      if (open && inp) {
        last = inp;
        updateHeader(inp.s, inp.feed);
        resize();
        centreOnPlayer(inp.s);
        mapKey = '';
        redraw(true);
        liveCanvas.focus({ preventScroll: true });
      } else if (!open && document.activeElement === liveCanvas) liveCanvas.blur();
    },
    /** Live redraw (throttled by the caller); the map layer only when its key changed. */
    update(inp: OverlayInput) {
      last = inp;
      if (!open) return;
      syncLegend();
      updateHeader(inp.s, inp.feed);
      redraw(false);
    },
    setReadout(text: string) {
      setText(readout, text);
    },
    onResize() {
      if (!open) return;
      resize();
      redraw(true);
    },
    dispose() {
      unregisterPad();
      viewportCache.dispose();
    },
  };
}
