/**
 * Minimap entry (minimap-plus): the always-on corner radar and the full-map overlay on M.
 *
 * Data comes only from the HUD store: `map`, `me`, `azimuth`, `dots` and the read-only
 * `minimap` feed copied by `hudSync.ts`. The minimap keeps its own HUD-side memory (trail,
 * visited rooms, waypoint) and never writes game state.
 *
 * Parts, each in `./minimap/`:
 *  - `geometry.ts`  pure maths (radar projection, rim angles, ping fade, zoom, hex snap)
 *  - `data.ts`      feed types, trail, visits, pack pings, threat memory
 *  - `icons.ts`     the 10 icon shapes and decay text marks
 *  - `staticLayer.ts` fog-of-war canvas, painted incrementally
 *  - `radar.ts`     corner radar painter (ring and ticks cached)
 *  - `overlay.ts`   full-map overlay (map layer cached, live layer throttled)
 *
 * Budget: the radar and the overlay live layer redraw at most 20 times per second.
 */
import { hexWorldBounds, worldToHex } from '../../sim/hex';
import { h, setText } from './dom';
import { createTrail, EMPTY_FEED, type MinimapFeed, type Waypoint } from './minimap/data';
import { GEOMETRY, headingDegrees } from './minimap/geometry';
import { createOverlay } from './minimap/overlay';
import { createRadarPainter } from './minimap/radar';
import { createFogLayer, shownUnderFog } from './minimap/staticLayer';
import './minimap/minimap.css';
import type { Part } from './part';
import type { HudState } from './state';

export const MINIMAP = {
  /** Radar size in CSS px, and below 600 px of window height. */
  size: 176,
  smallSize: 120,
  /** Minimum time between redraws (20 per second). */
  minRedrawMs: 50,
  /** Pulse period for pings and the waypoint (off with reduced motion). */
  pulseMs: 1600,
} as const;

export interface MinimapStats {
  radar: { count: number; ms: number };
  fog: { count: number; ms: number };
  fov: { count: number; ms: number };
  overlayMap: { count: number; ms: number };
  overlayLive: { count: number; ms: number };
}

export interface MinimapPart extends Part {
  toggleExpanded(): void;
  setExpanded(open: boolean): void;
  isExpanded(): boolean;
  /** HUD-side waypoint, or null. */
  waypoint(): Waypoint | null;
  setWaypoint(w: Waypoint | null): void;
  /** Redraw counters and total cost, for tests and the redraw budget. */
  stats(): MinimapStats;
  /** Rooms visited and total (non-corridor) this level. */
  visits(): { visited: number; total: number };
  trail(): { xs: readonly number[]; zs: readonly number[] };
  /** Fog state of a hex: 0 never seen, 1 remembered, 2 in view. */
  fogState(col: number, row: number): 0 | 1 | 2;
  /** Awake packs the minimap may show or ping (in view now or seen awake before). */
  knownPacks(): readonly { id: number }[];
  /** Zoom and placement helpers of the overlay, for tests. */
  overlay: ReturnType<typeof createOverlay>;
}

export interface MinimapOptions {
  /** The `[ATLAS N]` button of the Local Map header was activated. */
  onOpenAtlas?(): void;
}

export function createMinimap(opts: MinimapOptions = {}): MinimapPart {
  const canvas = h('canvas', {
    class: 'minimap-canvas',
    role: 'img',
    'aria-label': 'Minimap. Press M for the tactical map.',
    'data-testid': 'hud-minimap',
    title: 'Click or press [M] for the tactical map',
  });
  const hexEl = h('span', { class: 'mm-hex', 'data-testid': 'minimap-hex', text: 'HEX 000·000' });
  const subEl = h('span', { class: 'mm-sub', 'data-testid': 'minimap-sub', text: 'HDG 000° · RM 0/0' });
  const coordsEl = h('div', { class: 'minimap-coords mono', 'data-testid': 'minimap-readout' }, hexEl, subEl);
  const fog = createFogLayer();
  const radar = createRadarPainter();
  const trail = createTrail();
  let waypoint: Waypoint | null = null;
  let feed: MinimapFeed = EMPTY_FEED;
  /** Pack ids seen awake in view this level (HUD-side memory). */
  const packsSeenAwake = new Set<number>();
  let mapRev = -1;
  let mapKey = '';
  let lastDraw = Number.NEGATIVE_INFINITY;
  let size = 0;
  let dpr = 1;
  let last: HudState | null = null;
  const radarCost = { count: 0, ms: 0 };
  const ctx = canvas.getContext('2d');

  const overlay = createOverlay({
    fog,
    getWaypoint: () => waypoint,
    setWaypoint: (w) => {
      waypoint = w;
      lastDraw = Number.NEGATIVE_INFINITY;
      if (last) part.update(last);
    },
    onClose: () => setExpanded(false),
    onOpenAtlas: () => opts.onOpenAtlas?.(),
  });
  const el = h('div', { class: 'minimap' }, canvas, coordsEl, overlay.el);
  canvas.addEventListener('click', () => setExpanded(!overlay.isOpen()));

  const isTest =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('test') === '1';

  function sizeFor(): number {
    return typeof window !== 'undefined' && window.innerHeight <= 600 ? MINIMAP.smallSize : MINIMAP.size;
  }
  function fitCanvas(): void {
    const next = sizeFor();
    const nd = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (next === size && nd === dpr) return;
    size = next;
    dpr = nd;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
  }

  const pulse = (s: HudState, now: number) =>
    s.settings.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin((now / MINIMAP.pulseMs) * Math.PI * 2);

  function setExpanded(open: boolean): void {
    if (open === overlay.isOpen()) return;
    overlay.setOpen(open, last ? { s: last, feed, trail, pulse: 0.5 } : null);
    el.classList.toggle('is-expanded', open);
    lastDraw = Number.NEGATIVE_INFINITY;
  }

  // + and - zoom the overlay from anywhere while it is open; Escape closes it first.
  const onKey = (e: KeyboardEvent) => {
    if (!overlay.isOpen() || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') overlay.zoomBy(1);
    else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') overlay.zoomBy(-1);
    else if (e.key === 'Escape') setExpanded(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onResize = () => {
    lastDraw = Number.NEGATIVE_INFINITY;
    overlay.onResize();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
  }

  const part: MinimapPart = {
    el,
    overlay,
    isExpanded: () => overlay.isOpen(),
    toggleExpanded: () => setExpanded(!overlay.isOpen()),
    setExpanded,
    waypoint: () => waypoint,
    setWaypoint(w) {
      waypoint = w;
      lastDraw = Number.NEGATIVE_INFINITY;
    },
    visits: () => fog.visits.count(feed.rooms),
    fogState: (col, row) => (fog.isVisible(col, row) ? 2 : fog.isRevealed(col, row) ? 1 : 0),
    knownPacks: () => feed.packs,
    trail: () => trail,
    stats: () => {
      const o = overlay.stats();
      return {
        radar: { ...radarCost },
        fog: { ...fog.paints },
        fov: { ...fog.fovCost },
        overlayMap: o.map,
        overlayLive: o.live,
      };
    },
    dispose() {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
    },
    update(s) {
      last = s;
      const raw = s.minimap ?? EMPTY_FEED;
      const key = `${s.map.w}x${s.map.h}`;
      const levelChanged = s.map.rev !== mapRev || key !== mapKey;
      if (levelChanged) {
        mapRev = s.map.rev;
        mapKey = key;
        fog.reset(s.map, raw.rooms);
        packsSeenAwake.clear();
        const b = hexWorldBounds(s.map.w, s.map.h);
        overlay.setMapBounds(b.worldW, b.worldH);
        trail.clear();
        waypoint = null;
      }
      // HUD-side memory updates every store change (cheap); drawing is throttled.
      const feather = !s.settings.reducedMotion && s.settings.quality !== 'minimal';
      fog.update(s.me.x, s.me.z, feather);
      // Packs: only those in view now or seen awake before are known (never reveal one in black fog).
      for (const pk of raw.packs) if (shownUnderFog(fog, 'pack', pk.x, pk.z)) packsSeenAwake.add(pk.id);
      const known = raw.packs.filter((pk) => packsSeenAwake.has(pk.id));
      feed = known.length === raw.packs.length ? raw : { ...raw, packs: known };
      trail.push(s.me.x, s.me.z);
      if (waypoint && Math.hypot(waypoint.x - s.me.x, waypoint.z - s.me.z) <= GEOMETRY.arriveRadius) {
        waypoint = null;
        lastDraw = Number.NEGATIVE_INFINITY;
      }

      const now = performance.now();
      if (!levelChanged && now - lastDraw < MINIMAP.minRedrawMs) return;
      lastDraw = now;
      fitCanvas();
      const ph = pulse(s, now);
      if (ctx) {
        const t0 = performance.now();
        radar.draw(ctx, size, dpr, { s, feed, fog, trail, waypoint, pulse: ph });
        radarCost.count++;
        radarCost.ms += performance.now() - t0;
      }
      overlay.update({ s, feed, trail, pulse: ph });

      const hx = worldToHex(s.me.x, s.me.z);
      const v = fog.visits.count(feed.rooms);
      const hdg = headingDegrees(Math.cos(s.me.angle), Math.sin(s.me.angle));
      const pad = (n: number) => String(Math.max(0, n)).padStart(3, '0');
      setText(hexEl, `HEX ${pad(hx.col)}·${pad(hx.row)}`);
      setText(subEl, `HDG ${pad(hdg)}° · RM ${v.visited}/${v.total}`);
      const wpText = waypoint
        ? ` · WPT ${Math.round(Math.hypot(waypoint.x - s.me.x, waypoint.z - s.me.z))} M`
        : '';
      overlay.setReadout(`HEX ${pad(hx.col)}·${pad(hx.row)} · RM ${v.visited}/${v.total}${wpText}`);
    },
  };

  if (isTest && typeof window !== 'undefined') {
    (window as unknown as { __minimapCost?: () => unknown }).__minimapCost = () => {
      const st = part.stats();
      const avg = (c: { count: number; ms: number }) => ({
        count: c.count,
        avgMs: c.count ? +(c.ms / c.count).toFixed(3) : 0,
      });
      return {
        radar: avg(st.radar),
        fog: avg(st.fog),
        fov: avg(st.fov),
        overlayMap: avg(st.overlayMap),
        overlayLive: avg(st.overlayLive),
      };
    };
  }
  return part;
}
