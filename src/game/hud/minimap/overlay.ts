/**
 * Full-map overlay (M): a north-up panel over the middle of the screen. Two stacked canvases:
 * the map layer (fog blit, anchor rooms, scale bar) is redrawn only when the fog, zoom, pan or
 * size change; the live layer (trail, icons, packs, waypoint, player) at the radar's 20 Hz.
 *
 * Input: wheel and + / - zoom in 4 steps, drag pans, arrows pan while focused, Home recentres,
 * click or Enter sets a waypoint, Delete or Backspace clears it. The game keeps running and the
 * overlay never writes game state; the waypoint is a HUD marker only.
 */
import { createViewportCache } from '../../../engine/viewportCache';
import { hexToWorld } from '../../../sim/hex';
import { h, setText } from '../dom';
import type { HudState } from '../state';
import type { MinimapFeed, Waypoint } from './data';
import {
  fitScale,
  GEOMETRY,
  type OverlayView,
  overlaySize,
  panBy,
  pixelToWorld,
  snapToHex,
  stepZoom,
  viewToPixel,
  zoomAbout,
} from './geometry';
import { dotIcon, drawIcon, ICON_KINDS, ICON_LABEL } from './icons';
import { type FogLayer, shownUnderFog } from './staticLayer';

export interface OverlayDeps {
  fog: FogLayer;
  getWaypoint(): Waypoint | null;
  setWaypoint(w: Waypoint | null): void;
  onClose(): void;
  /** Quick switch to the World Sector Atlas; the caller closes this overlay. */
  onOpenAtlas?(): void;
}

export interface OverlayInput {
  s: HudState;
  feed: MinimapFeed;
  trail: { xs: readonly number[]; zs: readonly number[] };
  pulse: number;
}

export function createOverlay(deps: OverlayDeps) {
  const { fog } = deps;
  const mapCanvas = h('canvas', { class: 'mmo-map', 'aria-hidden': 'true' });
  const liveCanvas = h('canvas', {
    class: 'mmo-live',
    tabindex: 0,
    role: 'application',
    'aria-label': 'Tactical map. Arrows pan, plus and minus zoom, Enter sets a waypoint, Delete clears it.',
    'data-testid': 'minimap-overlay-canvas',
  });
  const stack = h('div', { class: 'mmo-stack' }, mapCanvas, liveCanvas);
  const zoomLabel = h('span', {
    class: 'mmo-zoom mono',
    'data-testid': 'minimap-zoom',
    text: `ZOOM ${GEOMETRY.zoomStart + 1}/${GEOMETRY.zoomSteps.length}`,
  });
  const btn = (label: string, aria: string, fn: () => void, testid: string) => {
    const b = h('button', {
      class: 'mmo-btn mono',
      type: 'button',
      'aria-label': aria,
      'data-testid': testid,
      text: label,
    });
    b.addEventListener('click', fn);
    return b;
  };
  const zoomOut = btn('−', 'Zoom out', () => zoomBy(-1), 'minimap-zoom-out');
  const zoomIn = btn('+', 'Zoom in', () => zoomBy(1), 'minimap-zoom-in');
  const clear = btn('CLR WPT', 'Clear waypoint', () => deps.setWaypoint(null), 'minimap-clear-waypoint');
  const close = btn('CLOSE [M]', 'Close tactical map', () => deps.onClose(), 'minimap-close');
  const atlas = btn(
    'ATLAS [N]',
    'Open the World Sector Atlas',
    () => deps.onOpenAtlas?.(),
    'minimap-open-atlas',
  );
  const readout = h('div', { class: 'mmo-readout mono', 'data-testid': 'minimap-overlay-readout' });
  const legend = h('ul', {
    class: 'mmo-legend mono',
    'aria-label': 'Legend',
    'data-testid': 'minimap-legend',
  });
  const dpr0 = typeof window !== 'undefined' ? Math.min(3, window.devicePixelRatio || 1) : 1;
  for (const k of ICON_KINDS) {
    const c = h('canvas', {
      class: 'mmo-legend-icon',
      width: 16 * dpr0,
      height: 16 * dpr0,
      'aria-hidden': 'true',
    });
    const g = c.getContext('2d');
    if (g) {
      g.setTransform(dpr0, 0, 0, dpr0, 0, 0);
      drawIcon(g, k, 8, 8);
    }
    legend.append(h('li', {}, c, h('span', { text: ICON_LABEL[k] })));
  }
  const head = h(
    'div',
    { class: 'mmo-head' },
    h('span', { class: 'mmo-title mono', text: '[ TACTICAL MAP ]' }),
    readout,
  );
  const tools = h('div', { class: 'mmo-tools' }, zoomOut, zoomLabel, zoomIn, clear, atlas, close);
  const side = h('div', { class: 'mmo-side' }, legend, tools);
  const el = h(
    'div',
    {
      class: 'minimap-overlay',
      hidden: true,
      role: 'region',
      'aria-label': 'Tactical map',
      'data-testid': 'minimap-overlay',
    },
    head,
    h('div', { class: 'mmo-body' }, stack, side),
  );

  let open = false;
  let size = 480;
  let dpr = 1;
  let zoom: number = GEOMETRY.zoomStart;
  let view: OverlayView = { cx: 0, cz: 0, ppm: 1, size };
  let mapKey = '';
  let mapW = 1;
  let mapH = 1;
  let last: OverlayInput | null = null;
  const mapRedraws = { count: 0, ms: 0 };
  const liveRedraws = { count: 0, ms: 0 };
  const p = { x: 0, y: 0 };
  const wpt = { x: 0, z: 0 };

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
    view = { ...view, cx: s.me.x, cz: s.me.z };
  }

  function zoomBy(delta: number, px = size / 2, py = size / 2): void {
    const next = stepZoom(zoom, delta);
    if (next === zoom) return;
    zoom = next;
    view = zoomAbout(view, ppmFor(zoom), px, py);
    setText(zoomLabel, `ZOOM ${zoom + 1}/${GEOMETRY.zoomSteps.length}`);
    redraw(true);
  }

  /** Sets, moves or (same hex) clears the waypoint at a world point. Returns what happened. */
  function placeAt(x: number, z: number): 'set' | 'cleared' | 'none' {
    const c = snapToHex(x, z);
    if (!fog.isRevealed(c.col, c.row) || !fog.isFloor(c.col, c.row)) return 'none';
    const cur = deps.getWaypoint();
    if (cur && cur.col === c.col && cur.row === c.row) {
      deps.setWaypoint(null);
      return 'cleared';
    }
    deps.setWaypoint(c);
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
  liveCanvas.addEventListener('keydown', (e) => {
    const step = size / 8;
    let handled = true;
    if (e.key === 'ArrowLeft') view = panBy(view, step, 0);
    else if (e.key === 'ArrowRight') view = panBy(view, -step, 0);
    else if (e.key === 'ArrowUp') view = panBy(view, 0, step);
    else if (e.key === 'ArrowDown') view = panBy(view, 0, -step);
    else if (e.key === 'Home' && last) centreOnPlayer(last.s);
    else if (e.key === 'Enter') placeAt(view.cx, view.cz);
    else if (e.key === 'Delete' || e.key === 'Backspace') deps.setWaypoint(null);
    else handled = false;
    if (!handled) return;
    // Keep arrows from also moving the player while the map has focus.
    e.preventDefault();
    e.stopPropagation();
    redraw(true);
  });

  function drawMap(): void {
    const g = mapCanvas.getContext('2d');
    if (!g) return;
    const t0 = performance.now();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    // Never-seen fog is pure black: nothing is drawn there.
    g.fillStyle = '#000000';
    g.fillRect(0, 0, size, size);
    if (fog.canvas) {
      const k = view.ppm / fog.ppm;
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
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (last) {
      for (const room of last.feed.rooms) {
        if (!room.anchor && room.kind !== 'anchor') continue;
        const col = room.x + Math.floor(room.w / 2);
        const row = room.y + Math.floor(room.h / 2);
        if (!fog.isRevealed(col, row)) continue;
        hexToWorld(col, row, wpt);
        viewToPixel(view, wpt.x, wpt.z, p);
        drawIcon(g, 'anchor', p.x, p.y, 1.2);
      }
    }
    // Hairline frame, north letter, scale bar.
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, size - 1, size - 1);
    const text = last ? Math.max(0.75, Math.min(2, last.s.settings.textScale)) : 1;
    g.font = `${Math.round(9 * text)}px "IBM Plex Mono", monospace`;
    g.textBaseline = 'top';
    g.textAlign = 'center';
    g.fillStyle = '#ff2442';
    g.fillText('N', size / 2, 6);
    const barM = view.ppm * 10 > 120 ? 5 : view.ppm * 10 > 40 ? 10 : 25;
    const barPx = barM * view.ppm;
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.moveTo(12, size - 14);
    g.lineTo(12 + barPx, size - 14);
    g.moveTo(12.5, size - 18);
    g.lineTo(12.5, size - 10);
    g.moveTo(12 + barPx - 0.5, size - 18);
    g.lineTo(12 + barPx - 0.5, size - 10);
    g.stroke();
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(`${barM} M`, 16 + barPx, size - 9);
    mapRedraws.count++;
    mapRedraws.ms += performance.now() - t0;
  }

  function drawLive(inp: OverlayInput): void {
    const g = liveCanvas.getContext('2d');
    if (!g) return;
    const t0 = performance.now();
    const { s, feed, trail } = inp;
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
    for (const c of feed.crates) {
      viewToPixel(view, c.x, c.z, p);
      if (inView(p.x, p.y) && shownUnderFog(fog, 'crate', c.x, c.z)) drawIcon(g, 'crate', p.x, p.y);
    }
    for (const d of s.dots) {
      viewToPixel(view, d.x, d.z, p);
      if (inView(p.x, p.y) && shownUnderFog(fog, d.kind, d.x, d.z)) drawIcon(g, dotIcon(d), p.x, p.y, 1.15);
    }
    for (const t of feed.threats) {
      viewToPixel(view, t.x, t.z, p);
      if (inView(p.x, p.y) && shownUnderFog(fog, t.kind, t.x, t.z)) drawIcon(g, t.kind, p.x, p.y, 1.15);
    }
    // Awake packs: thin crimson ring sized by pack, with a count.
    const text = Math.max(0.75, Math.min(2, s.settings.textScale));
    g.font = `${Math.round(8 * text)}px "IBM Plex Mono", monospace`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const pk of feed.packs) {
      viewToPixel(view, pk.x, pk.z, p);
      if (!inView(p.x, p.y) || !shownUnderFog(fog, 'pack', pk.x, pk.z)) continue;
      g.strokeStyle = `rgba(255,36,66,${(0.55 + 0.25 * inp.pulse).toFixed(3)})`;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(p.x, p.y, 7 + pk.n, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(255,36,66,0.9)';
      g.fillText(`×${pk.n}`, p.x + 9 + pk.n, p.y);
    }
    const wp = deps.getWaypoint();
    if (wp) {
      viewToPixel(view, wp.x, wp.z, p);
      drawIcon(g, 'waypoint', p.x, p.y, 1.4 + 0.2 * inp.pulse);
      // Hairline from the player to the waypoint.
      const q = viewToPixel(view, s.me.x, s.me.z);
      g.strokeStyle = 'rgba(24,224,208,0.45)';
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(q.x, q.y);
      g.lineTo(p.x, p.y);
      g.stroke();
      g.setLineDash([]);
    }
    // Player pinpoint and heading.
    viewToPixel(view, s.me.x, s.me.z, p);
    g.strokeStyle = '#ffffff';
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + Math.cos(s.me.angle) * 12, p.y + Math.sin(s.me.angle) * 12);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    g.fill();
    // Keyboard cursor: centre crosshair while focused.
    if (document.activeElement === liveCanvas) {
      g.strokeStyle = 'rgba(24,224,208,0.8)';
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
    const key = `${fog.rev}|${zoom}|${view.cx.toFixed(3)}|${view.cz.toFixed(3)}|${size}|${dpr}|${last.s.settings.textScale}`;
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
    zoomBy,
    placeAt,
    setMapBounds(worldW: number, worldH: number) {
      mapW = Math.max(1, worldW);
      mapH = Math.max(1, worldH);
      view = { ...view, ppm: ppmFor(zoom) };
    },
    setOpen(next: boolean, inp: OverlayInput | null) {
      if (next === open) return;
      open = next;
      el.hidden = !open;
      if (open) viewportCache.invalidate();
      if (open && inp) {
        last = inp;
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
      if (open) redraw(false);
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
      viewportCache.dispose();
    },
  };
}

export type Overlay = ReturnType<typeof createOverlay>;
