import { h, setAttr } from '../dom';
import type { HudState } from '../state';
import type { Waypoint } from './data';

import { GEOMETRY, zoomText } from './geometry';
import { drawIcon, drawMarkerShape, ICON_KINDS, ICON_LABEL } from './icons';
import { atlasButton, btn } from './mapButton';
import { createMapKey } from './mapKey';
import { listMapMarkerProviders, type MapMarker, type MapMarkerProvider } from './registry';
import type { RoutePoints } from './routeLine';
import type { FogLayer } from './staticLayer';
import { DEFAULT_MAP_TOKENS, type MapTokens } from './tokens';

export interface OverlayDeps {
  fog: FogLayer;
  getWaypoint(): Waypoint | null;
  getRoute?(): RoutePoints;
  onTravel?(pin: Waypoint): void;
  setWaypoint(w: Waypoint | null): void;
  onClose(): void;
  /** Quick switch to the World Sector Atlas; the caller closes this overlay. */
  onOpenAtlas?(): void;
  /** Optional skinnable token reader; defaults to `DEFAULT_MAP_TOKENS`. */
  getTokens?(): MapTokens;
  /** Optional provider marker collector override. */
  getProviderMarkers?(s: HudState, hidden: ReadonlySet<string>): readonly MapMarker[];
  /** Optional provider list override. */
  getProviders?(): readonly MapMarkerProvider[];
  /** Optional callback whenever legend category visibility changes. */
  onHiddenCategoriesChange?(hidden: ReadonlySet<string>): void;
}

export const HOSTILES = new Set(['enemy', 'elite', 'boss', 'pack']);
const BUILTIN_CATEGORIES: ReadonlySet<string> = new Set(ICON_KINDS);
export function overlayControls(
  deps: OverlayDeps,
  zoomBy: (delta: number) => void,
  toggleMode: () => void,
  changed: () => void,
) {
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
    text: zoomText(GEOMETRY.zoomStart),
  });
  const zoomOut = btn('−', 'Zoom out', () => zoomBy(-1), 'minimap-zoom-out');
  const zoomIn = btn('+', 'Zoom in', () => zoomBy(1), 'minimap-zoom-in');
  const modeToggle = btn('OVERLAY', 'Toggle transparent overlay mode', toggleMode, 'minimap-mode-toggle');
  setAttr(modeToggle, 'aria-pressed', 'false');
  const clear = btn('CLR WPT', 'Clear waypoint', () => deps.setWaypoint(null), 'minimap-clear-waypoint');
  const close = btn('CLOSE', 'Close tactical map', () => deps.onClose(), 'minimap-close');
  const atlas = atlasButton(() => deps.onOpenAtlas?.());
  const sectorEl = h('span', {
    class: 'mmo-title mono',
    'data-testid': 'minimap-overlay-sector',
    text: '[ TACTICAL MAP ]',
  });
  const clearanceEl = h('span', {
    class: 'mmo-clearance mono',
    'data-testid': 'minimap-overlay-clearance',
    text: '',
  });
  const readout = h('div', { class: 'mmo-readout mono', 'data-testid': 'minimap-overlay-readout' });
  const legend = h('ul', {
    class: 'mmo-legend mono',
    'aria-label': 'Legend',
    'data-testid': 'minimap-legend',
  });

  const hiddenCategories = new Set<string>();
  const legendButtons = new Map<string, HTMLButtonElement>();
  const dynamicLegendItems = new Map<string, HTMLLIElement>();
  const initializedProviderDefaults = new Set<string>();
  let legendSignature = '';

  const dpr0 = typeof window !== 'undefined' ? Math.min(3, window.devicePixelRatio || 1) : 1;

  function applyLegendButtonState(category: string, button: HTMLButtonElement): void {
    const visible = !hiddenCategories.has(category);
    setAttr(button, 'aria-pressed', visible ? 'true' : 'false');
    setAttr(button, 'data-hidden', visible ? 'false' : 'true');
    button.className = visible ? 'mmo-legend-btn mono' : 'mmo-legend-btn mono is-hidden';
  }

  function makeLegendItem(
    category: string,
    label: string,
    drawPreview: (g: CanvasRenderingContext2D) => void,
  ): HTMLLIElement {
    const c = h('canvas', {
      class: 'mmo-legend-icon',
      width: 16 * dpr0,
      height: 16 * dpr0,
      'aria-hidden': 'true',
    });
    const g = c.getContext('2d');
    if (g) {
      g.setTransform(dpr0, 0, 0, dpr0, 0, 0);
      drawPreview(g);
    }
    const button = h(
      'button',
      {
        class: 'mmo-legend-btn mono',
        type: 'button',
        'aria-pressed': 'true',
        'data-category': category,
        'data-testid': `minimap-legend-${category}`,
      },
      c,
      h('span', { text: label }),
    );
    applyLegendButtonState(category, button);
    button.addEventListener('click', () => {
      toggleCategory(category);
    });
    legendButtons.set(category, button);
    return h('li', {}, button);
  }

  for (const k of ICON_KINDS) {
    if (HOSTILES.has(k)) continue;
    legend.append(makeLegendItem(k, ICON_LABEL[k], (g) => drawIcon(g, k, 8, 8)));
  }

  const routeStatus = h('li', { 'aria-live': 'polite' });
  const head = h('div', { class: 'mmo-head' }, sectorEl, clearanceEl, readout);
  const tools = h('div', { class: 'mmo-tools' }, zoomOut, zoomLabel, zoomIn, modeToggle, clear, atlas, close);
  const travel = btn(
    'TRAVEL',
    'Walk to waypoint',
    () => {
      const pin = deps.getWaypoint();
      if (pin && deps.getRoute?.().length) deps.onTravel?.(pin);
    },
    'minimap-travel',
  );
  if (deps.onTravel) tools.append(travel);
  const key = createMapKey();
  const side = h('div', { class: 'mmo-side' }, legend, key.el, tools);
  const getTokens = (): MapTokens => deps.getTokens?.() ?? DEFAULT_MAP_TOKENS;
  const getProviders = (): readonly MapMarkerProvider[] => deps.getProviders?.() ?? listMapMarkerProviders();

  function syncLegend(): void {
    const provs = getProviders();
    const sig = provs
      .map((pr) => `${pr.id}:${pr.category}:${pr.label}:${pr.color ?? ''}:${pr.shape ?? ''}`)
      .join('|');
    if (sig === legendSignature) return;
    legendSignature = sig;

    const activeDynamic = new Map<string, MapMarkerProvider>();
    for (const pr of provs) {
      if (BUILTIN_CATEGORIES.has(pr.category)) continue;
      if (!activeDynamic.has(pr.category)) activeDynamic.set(pr.category, pr);
      if (!initializedProviderDefaults.has(pr.category)) {
        initializedProviderDefaults.add(pr.category);
        if (pr.defaultVisible === false) hiddenCategories.add(pr.category);
      }
    }

    for (const [cat, li] of dynamicLegendItems) {
      if (!activeDynamic.has(cat)) {
        if (typeof li.remove === 'function') li.remove();
        dynamicLegendItems.delete(cat);
        legendButtons.delete(cat);
      }
    }

    const tokens = getTokens();
    for (const [cat, pr] of activeDynamic) {
      if (dynamicLegendItems.has(cat)) continue;
      const li = makeLegendItem(cat, pr.label, (g) =>
        drawMarkerShape(g, pr.shape ?? 'diamond', 8, 8, 1, pr.color ?? tokens.waypoint),
      );
      dynamicLegendItems.set(cat, li);
      legend.append(li);
    }
  }

  function toggleCategory(category: string): boolean {
    if (hiddenCategories.has(category)) hiddenCategories.delete(category);
    else hiddenCategories.add(category);
    const button = legendButtons.get(category);
    if (button) applyLegendButtonState(category, button);

    deps.onHiddenCategoriesChange?.(hiddenCategories);
    changed();
    return !hiddenCategories.has(category);
  }

  return {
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
  };
}
