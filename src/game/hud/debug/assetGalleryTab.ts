/** Read-only visual catalog and live asset memory telemetry. */
import { getAssetMemoryStats } from '../../../engine/assets/loader';
import { h, setText } from '../dom';
import { buildCatalog } from './assetGalleryTab/catalog';
import { CATEGORIES, type GalleryCategory } from './assetGalleryTab/categories';
import { ensureGalleryStyles } from './assetGalleryTab/styles';
import type { DebugTabMount } from './types';
import { emptyState, searchBox, section, toolbar } from './ui';
export const mountAssetGalleryTab: DebugTabMount = (ctx) => {
  ensureGalleryStyles();

  const catalog = buildCatalog(ctx.log);
  let activeCategory: GalleryCategory = 'ALL';
  let query = '';

  const counts = new Map<GalleryCategory, number>();
  counts.set('ALL', catalog.length);
  for (const item of catalog) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  const telemetryBar = h('div', {
    class: 'dbgx-ag-telemetry mono',
    'data-testid': 'dbg-memory-telemetry',
  });
  const pillBar = h('div', { class: 'dbgx-ag-pills', role: 'group', 'aria-label': 'Asset category filter' });
  const pillBtns = new Map<GalleryCategory, HTMLButtonElement>();
  const summary = h('span', { class: 'muted mono dbgx-ag-summary' });
  const grid = h('div', { class: 'dbgx-ag-grid' });

  const refreshTelemetry = () => {
    const stats = getAssetMemoryStats();
    const pct = Math.round(stats.utilizationRatio * 100);
    setText(
      telemetryBar,
      `VRAM EST: ${stats.estimatedVramMB.toFixed(1)} / ${stats.budgetMB} MB (${pct}%) · SURFACES: ${stats.countsByKind.surface} · PROPS: ${stats.countsByKind.prop} · EVICTIONS: ${stats.totalEvictions}`,
    );
  };

  const render = () => {
    refreshTelemetry();
    for (const [cat, btn] of pillBtns) {
      const on = cat === activeCategory;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
    const q = query.trim().toLowerCase();
    const filtered = catalog.filter(
      (item) =>
        (activeCategory === 'ALL' || item.category === activeCategory) && (!q || item.searchText.includes(q)),
    );
    setText(summary, `SHOWING ${filtered.length} / ${catalog.length} ASSETS`);
    if (filtered.length === 0) {
      grid.replaceChildren(emptyState('dbg-asset-gallery-empty', 'No assets match the current filter.'));
      return;
    }
    grid.replaceChildren(...filtered.map((item) => item.render()));
  };

  for (const cat of CATEGORIES) {
    const btn = h('button', {
      type: 'button',
      class: 'dbgx-ag-pill',
      'data-gallery-cat': cat,
      text: `${cat} (${counts.get(cat) ?? 0})`,
    });
    btn.addEventListener('click', () => {
      activeCategory = cat;
      ctx.log(`Asset Gallery filter: ${cat}`);
      render();
    });
    pillBtns.set(cat, btn);
    pillBar.append(btn);
  }

  const search = searchBox(
    'Filter tilesets, PBR textures, characters, GLBs, hexes...',
    (v) => {
      query = v;
      render();
    },
    'dbg-asset-gallery-search',
  );

  const el = section(
    h('h4', { class: 'dbg-group-title', text: 'SECTOR ZERO // VISUAL ASSET GALLERY' }),
    telemetryBar,
    pillBar,
    toolbar(search, summary),
    grid,
  );
  el.dataset.testid = 'dbg-asset-gallery';
  render();
  return {
    el,
    update: () => {
      refreshTelemetry();
    },
  };
};
