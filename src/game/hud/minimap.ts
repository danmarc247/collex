/**
 * Minimap entry (minimap-plus + ui-map-and-waypoint-system): the always-on corner radar
 * (with discrete `[+]`/`[-]` zoom controls, skinnable `--map-*` tokens, live heading cone,
 * unified active waypoint rim chevron + distance readout, `3.5 m` custom waypoint auto-clear,
 * and external provider markers) and the dual-mode Large Tactical Map overlay on M.
 *
 * Data comes only from the HUD store: `map`, `me`, `azimuth`, `dots`, `place`, `sectorClearance`,
 * and the read-only `minimap` feed copied by `hudSync.ts`. The minimap keeps its own HUD-side
 * memory (trail, visited rooms, waypoint, zoom) and never writes game state.
 */
import { hexWorldBounds, worldToHex } from '../../sim/core';
import { PLAYER } from '../../sim/tuning';
import { h, setAttr, setHidden, setText } from './dom';
import { keyHints } from './keyHints';
import { createTrail, EMPTY_FEED, type MinimapFeed, type Waypoint } from './minimap/data';
import {
  type ActiveWaypoint,
  formatDistanceMetres,
  GEOMETRY,
  headingDegrees,
  RADAR_ZOOM_STEPS,
  radarRangeMetres,
  radarScaleForStep,
  resolveActiveWaypoint,
  stepRadarZoom,
} from './minimap/geometry';
import { createOverlay } from './minimap/overlay';
import { createRadarPainter } from './minimap/radar';
import {
  collectProviderMarkers,
  listMapMarkerProviders,
  onMapMarkerProvidersChange,
} from './minimap/registry';
import { createWaypointRoute } from './minimap/route';
import { createFogLayer, shownUnderFog } from './minimap/staticLayer';
import { createMapTokenCache, type MapTokens } from './minimap/tokens';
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
  /** HUD-side custom waypoint pin, or null. */
  waypoint(): Waypoint | null;
  route(): readonly { x: number; z: number }[];
  setWaypoint(w: Waypoint | null): void;
  /** Resolved active guidance waypoint (custom pin > rimPointer provider > exit). */
  activeWaypoint(): ActiveWaypoint | null;
  /** Discrete corner-radar zoom step index (0..2) and current scale (px/m). */
  radarZoomIndex(): number;
  radarScale(): number;
  zoomRadar(delta: number): void;
  /** Cached skinnable `--map-*` tokens and explicit refresh hook for theme changes. */
  tokens(): MapTokens;
  refreshTokens(): void;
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
  onTravel?(target: Waypoint): void;
  /** The `[ATLAS N]` button of the Local Map header was activated. */
  onOpenAtlas?(): void;
  /** Clock in milliseconds for redraw throttling and pulse phase (defaults to `performance.now`). */
  now?: () => number;
}

export function createMinimap(opts: MinimapOptions = {}): MinimapPart {
  const nowFn = opts.now ?? (() => performance.now());
  const canvas = h('canvas', {
    class: 'minimap-canvas',
    role: 'img',
    'aria-label': 'Minimap',
    'data-testid': 'hud-minimap',
    title: 'Click for the tactical map',
  });
  const zoomOutBtn = h('button', {
    class: 'minimap-zoom-btn mono',
    type: 'button',
    'aria-label': 'Zoom out minimap',
    'data-testid': 'minimap-radar-zoom-out',
    text: '−',
  });
  const zoomInBtn = h('button', {
    class: 'minimap-zoom-btn mono',
    type: 'button',
    'aria-label': 'Zoom in minimap',
    'data-testid': 'minimap-radar-zoom-in',
    text: '+',
  });
  const zoomControls = h('div', { class: 'minimap-zoom-controls' }, zoomOutBtn, zoomInBtn);
  const wptDistEl = h('span', {
    class: 'minimap-wpt-dist mono',
    'data-testid': 'minimap-waypoint-dist',
    hidden: true,
    text: '',
  });
  const radarWrap = h(
    'div',
    { class: 'minimap-radar-wrap', 'data-hud-region': 'minimap' },
    canvas,
    zoomControls,
    wptDistEl,
  );

  const hexEl = h('span', { class: 'mm-hex', 'data-testid': 'minimap-hex', text: 'HEX 000·000' });
  const subEl = h('span', { class: 'mm-sub', 'data-testid': 'minimap-sub', text: 'HDG 000° · RM 0/0' });
  const coordsEl = h('div', { class: 'minimap-coords mono', 'data-testid': 'minimap-readout' }, hexEl, subEl);
  const fog = createFogLayer();
  const radar = createRadarPainter();
  const trail = createTrail();
  const tokenCache = createMapTokenCache();
  let waypoint: Waypoint | null = null;
  let travelPin: Waypoint | null = null;
  const routing = createWaypointRoute();
  let route: ReturnType<typeof routing.read> = [];
  let activeWp: ActiveWaypoint | null = null;
  let radarZoomIdx: number = GEOMETRY.radarZoomStart;
  let feed: MinimapFeed = EMPTY_FEED;
  /** Pack ids seen awake in view this level (HUD-side memory). */
  const packsSeenAwake = new Set<number>();
  const knownPacksScratch: MinimapFeed['packs'][number][] = [];
  let prevSettings: HudState['settings'] | undefined;
  let prevRawFeed: MinimapFeed | null = null;
  let prevPacksSeenSize = -1;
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
    getRoute: () => route,
    onTravel: opts.onTravel
      ? (pin) => {
          travelPin = pin;
          opts.onTravel?.(pin);
          setExpanded(false);
        }
      : undefined,
    setWaypoint: (w) => {
      waypoint = w;
      lastDraw = Number.NEGATIVE_INFINITY;
      if (last) part.update(last);
    },
    onClose: () => setExpanded(false),
    onOpenAtlas: () => opts.onOpenAtlas?.(),
    getTokens: () => tokenCache.get(el),
    getProviders: () => listMapMarkerProviders(),
    onHiddenCategoriesChange: () => {
      lastDraw = Number.NEGATIVE_INFINITY;
      if (last) part.update(last);
    },
  });
  const el = h('div', { class: 'minimap' }, radarWrap, coordsEl, overlay.el);
  canvas.addEventListener('click', () => setExpanded(!overlay.isOpen()));

  function syncZoomButtons(): void {
    const atMin = radarZoomIdx <= 0;
    const atMax = radarZoomIdx >= RADAR_ZOOM_STEPS.length - 1;
    zoomOutBtn.disabled = atMin;
    zoomInBtn.disabled = atMax;
    setAttr(zoomOutBtn, 'aria-disabled', atMin ? 'true' : 'false');
    setAttr(zoomInBtn, 'aria-disabled', atMax ? 'true' : 'false');
  }
  syncZoomButtons();

  function zoomRadar(delta: number): void {
    const next = stepRadarZoom(radarZoomIdx, delta);
    if (next === radarZoomIdx) return;
    radarZoomIdx = next;
    syncZoomButtons();
    lastDraw = Number.NEGATIVE_INFINITY;
    if (last) part.update(last);
  }

  zoomOutBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    zoomRadar(-1);
  });
  zoomInBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    zoomRadar(1);
  });

  const unsubProviders = onMapMarkerProvidersChange(() => {
    overlay.syncLegend();
    lastDraw = Number.NEGATIVE_INFINITY;
    if (last) part.update(last);
  });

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
    el.classList?.toggle('is-expanded', open);
    lastDraw = Number.NEGATIVE_INFINITY;
  }

  // + and - zoom the overlay from anywhere while it is open; Tab toggles overlay mode; Escape closes it first.
  const onKey = (e: KeyboardEvent) => {
    if (!overlay.isOpen() || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') overlay.zoomBy(1);
    else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') overlay.zoomBy(-1);
    else if (e.key === 'Tab') overlay.toggleMode();
    else if (e.key === 'Escape') setExpanded(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onResize = () => {
    lastDraw = Number.NEGATIVE_INFINITY;
    overlay.onResize();
  };
  const listeners = new AbortController();
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey, { capture: true, signal: listeners.signal });
    window.addEventListener('resize', onResize, { signal: listeners.signal });
  }

  const part: MinimapPart = {
    el,
    overlay,
    isExpanded: () => overlay.isOpen(),
    toggleExpanded: () => setExpanded(!overlay.isOpen()),
    setExpanded,
    waypoint: () => waypoint,
    route: () => route,
    setWaypoint(w) {
      waypoint = w;
      lastDraw = Number.NEGATIVE_INFINITY;
    },
    activeWaypoint: () => activeWp,
    radarZoomIndex: () => radarZoomIdx,
    radarScale: () => radarScaleForStep(radarZoomIdx),
    zoomRadar,
    tokens: () => tokenCache.get(el),
    refreshTokens() {
      tokenCache.invalidate();
      lastDraw = Number.NEGATIVE_INFINITY;
      if (last) part.update(last);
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
      unsubProviders();
      overlay.dispose();
      listeners.abort();
    },
    update(s) {
      if (s.settings !== prevSettings) {
        prevSettings = s.settings;
        const shortcut = keyHints(s.settings).of('localMap');
        setAttr(
          canvas,
          'title',
          shortcut ? `Click or press [${shortcut}] for the tactical map` : 'Click for the tactical map',
        );
        setAttr(
          canvas,
          'aria-label',
          shortcut
            ? `Minimap. Press ${shortcut} for the tactical map.`
            : 'Minimap. Click for the tactical map.',
        );
      }
      last = s;
      const isPrologue = (s.onboardingStage ?? 3) === 0;
      setHidden(radarWrap, !!s.map.finale);
      setHidden(coordsEl, !!s.map.finale || isPrologue);
      setHidden(zoomControls, isPrologue);
      const raw = s.minimap ?? EMPTY_FEED;
      const key = `${s.map.w}x${s.map.h}`;
      const levelChanged = s.map.rev !== mapRev || key !== mapKey;
      if (levelChanged) {
        mapRev = s.map.rev;
        mapKey = key;
        fog.reset(s.map, raw.rooms);
        packsSeenAwake.clear();
        prevRawFeed = null;
        prevPacksSeenSize = -1;
        const b = hexWorldBounds(s.map.w, s.map.h);
        overlay.setMapBounds(b.worldW, b.worldH);
        trail.clear();
        waypoint = null;
      }
      // HUD-side memory updates every store change (cheap); drawing is throttled.
      const feather = !s.settings.reducedMotion && s.settings.quality !== 'minimal';
      fog.update(s.me.x, s.me.z, feather);
      // Packs: only those in view now or seen awake before are known (never reveal one in black fog).
      for (let i = 0; i < raw.packs.length; i++) {
        const pk = raw.packs[i];
        if (pk && shownUnderFog(fog, 'pack', pk.x, pk.z)) packsSeenAwake.add(pk.id);
      }
      if (raw !== prevRawFeed || packsSeenAwake.size !== prevPacksSeenSize) {
        prevRawFeed = raw;
        prevPacksSeenSize = packsSeenAwake.size;
        knownPacksScratch.length = 0;
        for (let i = 0; i < raw.packs.length; i++) {
          const pk = raw.packs[i];
          if (pk && packsSeenAwake.has(pk.id)) knownPacksScratch.push(pk);
        }
        feed = knownPacksScratch.length === raw.packs.length ? raw : { ...raw, packs: knownPacksScratch };
      }
      trail.push(s.me.x, s.me.z);
      // A travel destination remains pinned to the click-to-move arrival radius, even after a stop.
      if (
        waypoint &&
        Math.hypot(waypoint.x - s.me.x, waypoint.z - s.me.z) <=
          (travelPin === waypoint ? PLAYER.arriveRadius : GEOMETRY.arriveRadius)
      ) {
        waypoint = null;
        lastDraw = Number.NEGATIVE_INFINITY;
      }

      routing.setGoal(waypoint);
      route = routing.read(feed.grid, s.me, feed.tick ?? 0);
      const now = nowFn();
      if (!levelChanged && now - lastDraw < MINIMAP.minRedrawMs) return;
      lastDraw = now;
      fitCanvas();
      const ph = pulse(s, now);
      const tokens = tokenCache.get(el);
      const scale = radarScaleForStep(radarZoomIdx);
      const providerMarkers = collectProviderMarkers(
        { scene: s.scene, depth: s.depth, me: s.me, decay: s.decay },
        fog,
        overlay.hiddenCategories(),
      );
      activeWp = resolveActiveWaypoint(waypoint, s.dots, providerMarkers);

      if (ctx) {
        const t0 = performance.now();
        radar.draw(ctx, size, dpr, {
          s,
          feed,
          fog,
          trail,
          waypoint,
          route,
          pulse: ph,
          radarScale: scale,
          tokens,
          activeWaypoint: activeWp,
          providerMarkers,
        });
        radarCost.count++;
        radarCost.ms += performance.now() - t0;
      }
      overlay.update({ s, feed, trail, pulse: ph });

      const range = radarRangeMetres(size, scale);
      if (activeWp) {
        const dist = Math.hypot(activeWp.x - s.me.x, activeWp.z - s.me.z);
        if (dist > range) {
          setText(wptDistEl, formatDistanceMetres(dist));
          setHidden(wptDistEl, false);
        } else {
          setHidden(wptDistEl, true);
        }
      } else {
        setHidden(wptDistEl, true);
      }

      const hx = worldToHex(s.me.x, s.me.z);
      const v = fog.visits.count(feed.rooms);
      const hdg = headingDegrees(Math.cos(s.me.angle), Math.sin(s.me.angle));
      const pad = (n: number) => String(Math.max(0, n)).padStart(3, '0');
      setText(hexEl, `HEX ${pad(hx.col)}·${pad(hx.row)}`);
      setText(subEl, `HDG ${pad(hdg)}° · RM ${v.visited}/${v.total}`);
      const wpText = activeWp
        ? ` · ${activeWp.source === 'custom' ? 'WPT' : 'OBJ'} ${formatDistanceMetres(
            Math.hypot(activeWp.x - s.me.x, activeWp.z - s.me.z),
          )}`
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
