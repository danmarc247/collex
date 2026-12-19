/**
 * Debug tab: ASSET GALLERY (read-only visual & telemetry catalog).
 *
 * Interactive Swiss monochrome gallery of Sector Zero assets:
 *  - 21 Tilesets (5 Outposts + 16 Zones across 5 Installments) with palette swatches, mural & floor previews
 *  - 7 Bespoke WebP Murals (/assets/murals/*.webp)
 *  - 24 Scanned CC0 PBR Texture Sets (/assets/textures/*_color.webp)
 *  - 17 Enemy Archetypes, 6 Installment Bosses, 5 Weapons, 22 Landmarks, and 34 Environment Props
 */
import { SURFACES, type SurfaceId } from '../../../engine/assets/manifest';
import { bossSpecForInstallment, bossSpecForTileset } from '../../view/actors/bossModels';
import { ENEMY_ARCHETYPE_GLBS } from '../../view/actors/enemyModels';
import { WEAPON_GLBS } from '../../view/actors/weaponModels';
import { TILESET_FLOOR } from '../../view/level/floor/floorSurfaces';
import { TILESET_LANDMARKS } from '../../view/level/murals';
import { propSpecsFor } from '../../view/level/props/tilesetProps';
import {
  INSTALLMENTS,
  type InstallmentIndex,
  TILESET_IDS,
  TILESETS,
  type TilesetId,
  type TilesetSpec,
} from '../../view/level/tilesets';
import { h, setText } from '../dom';
import type { DebugTabMount } from './types';
import { chip, emptyState, searchBox, section, toolbar } from './ui';

type GalleryCategory =
  'ALL' | 'TILESETS' | 'MURALS' | 'TEXTURES' | 'ENEMIES' | 'BOSSES' | 'WEAPONS' | 'LANDMARKS' | 'PROPS';

const CATEGORIES: readonly GalleryCategory[] = [
  'ALL',
  'TILESETS',
  'MURALS',
  'TEXTURES',
  'ENEMIES',
  'BOSSES',
  'WEAPONS',
  'LANDMARKS',
  'PROPS',
];

const EXTRA_TEXTURES: readonly { id: string; tile: number; note: string }[] = [
  { id: 'ph_extra_clean_asphalt', tile: 3, note: 'Supplemental clean asphalt scan' },
  { id: 'ph_extra_dark_rock', tile: 3.5, note: 'Supplemental dark mineral rock scan' },
  { id: 'ph_extra_metal_grate_rusty', tile: 2.5, note: 'Supplemental oxidized steel grate scan' },
  { id: 'ph_extra_ribbed_concrete_wall', tile: 3, note: 'Supplemental ribbed concrete wall scan' },
];

const EXTRA_LANDMARKS: readonly string[] = [
  'biome_finale_water_curb.glb',
  'biome_hub_terminal_bank.glb',
  'biome_violet_truss.glb',
];

const SCIFI_PROPS: readonly string[] = [
  'scifi_cable_spool.glb',
  'scifi_conduit_pipe_bundle.glb',
  'scifi_cryo_canister.glb',
  'scifi_floor_monitor.glb',
  'scifi_holo_beacon.glb',
  'scifi_patch_cable_rack.glb',
  'scifi_vent_grate_box.glb',
  'scifi_warning_bollard.glb',
];

const hexCss = (c: number): string => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

function assetUrl(relPath: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}assets/${relPath.replace(/^\/?assets\//, '')}`;
}

function wallSurfaceFor(tileset: TilesetSpec): SurfaceId {
  if (tileset.whiteMode) return 'ph_concrete_tiles';
  if (
    tileset.wallMode === 'ferrofluid_iron' ||
    tileset.wallMode === 'amber_spore' ||
    tileset.wallMode === 'scanline_monolith'
  ) {
    return 'ph_metal_plate';
  }
  if (tileset.wallMode === 'cad_wireframe' || tileset.wallMode === 'astrolabe_dark') {
    return 'ph_antiskid';
  }
  return 'ph_concrete_damaged';
}

function ensureGalleryStyles(): void {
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
  font-size: 10px;
  letter-spacing: 0.12em;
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
  font-size: 9.5px;
  letter-spacing: 0.1em;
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
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #f5f5f7;
  word-break: break-word;
}
.hud .dbgx-ag-meta {
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1.45;
  color: #8c8c94;
  word-break: break-word;
}
.hud .dbgx-ag-hexes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  color: rgba(255, 255, 255, 0.8);
}
`;
  document.head.append(style);
}

function previewImg(src: string, alt: string): HTMLElement {
  const box = h('div', { class: 'dbgx-ag-thumb-box' });
  const img = h('img', {
    class: 'dbgx-ag-thumb',
    src,
    alt,
    loading: 'lazy',
  });
  img.addEventListener('error', () => {
    box.replaceChildren(h('div', { class: 'dbgx-ag-fallback', text: 'PREVIEW UNAVAILABLE' }));
  });
  box.append(img);
  return box;
}

function swatchBar(ts: TilesetSpec): HTMLElement {
  const colors = [ts.bgColor, ts.floorTint, ts.wallTint, ts.primaryAccent, ts.secondaryAccent];
  return h(
    'span',
    { class: 'dbg-swatches', title: 'Palette: bg / floor / wall / primary / secondary' },
    ...colors.map((c) => {
      const s = h('span', { class: 'dbg-swatch' });
      s.style.background = hexCss(c);
      return s;
    }),
  );
}

function jumpTo(scene: string, tileset: TilesetId): void {
  const params = new URLSearchParams(window.location.search);
  params.set('scene', scene);
  params.set('tileset', tileset);
  window.location.search = params.toString();
}

interface GalleryItem {
  readonly category: Exclude<GalleryCategory, 'ALL'>;
  readonly searchText: string;
  readonly render: () => HTMLElement;
}

function buildCatalog(log: (msg: string) => void): GalleryItem[] {
  const items: GalleryItem[] = [];

  // Reverse maps
  const muralTilesets = new Map<string, TilesetId[]>();
  const landmarkTilesets = new Map<string, TilesetId[]>();
  for (const tid of TILESET_IDS) {
    const lm = TILESET_LANDMARKS[tid];
    if (lm?.muralWebp) {
      const file = lm.muralWebp.split('/').pop() ?? lm.muralWebp;
      const list = muralTilesets.get(file) ?? [];
      list.push(tid);
      muralTilesets.set(file, list);
    }
    if (lm?.landmarkGlb) {
      const file = lm.landmarkGlb.split('/').pop() ?? lm.landmarkGlb;
      const list = landmarkTilesets.get(file) ?? [];
      list.push(tid);
      landmarkTilesets.set(file, list);
    }
  }

  const floorUsage = new Map<string, TilesetId[]>();
  const wallUsage = new Map<string, TilesetId[]>();
  for (const tid of TILESET_IDS) {
    const fl = TILESET_FLOOR[tid]?.set;
    const wl = wallSurfaceFor(TILESETS[tid]);
    if (fl) {
      const list = floorUsage.get(fl) ?? [];
      list.push(tid);
      floorUsage.set(fl, list);
    }
    const wList = wallUsage.get(wl) ?? [];
    wList.push(tid);
    wallUsage.set(wl, wList);
  }

  // 1. TILESETS (21)
  for (const inst of INSTALLMENTS) {
    const entries: { id: TilesetId; role: 'OUTPOST' | 'ZONE' | 'FINALE' }[] = [
      { id: inst.hub, role: 'OUTPOST' },
      ...inst.zones.map((z) => ({ id: z, role: 'ZONE' as const })),
      ...(inst.finale ? [{ id: inst.finale, role: 'FINALE' as const }] : []),
    ];
    for (const { id, role } of entries) {
      const ts = TILESETS[id];
      const floorSpec = TILESET_FLOOR[id];
      const wallSet = wallSurfaceFor(ts);
      const lm = TILESET_LANDMARKS[id];
      const muralFile = lm?.muralWebp?.split('/').pop() ?? '—';
      const lmFile = lm?.landmarkGlb.split('/').pop() ?? '—';
      const props = propSpecsFor(ts);
      const hexes = [ts.bgColor, ts.floorTint, ts.wallTint, ts.primaryAccent, ts.secondaryAccent].map(hexCss);
      const scene =
        role === 'OUTPOST'
          ? 'hub'
          : inst.installment === 1
            ? 'tenement'
            : inst.installment === 2
              ? 'foundry'
              : 'stacks';
      const searchText = [
        id,
        ts.label,
        inst.name,
        role,
        floorSpec?.set,
        ts.floorMode,
        wallSet,
        ts.wallMode,
        lmFile,
        muralFile,
        ...hexes,
        ...props.map(([, p]) => p),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      items.push({
        category: 'TILESETS',
        searchText,
        render: () => {
          const jumpBtn = h('button', {
            type: 'button',
            class: 'dbg-jump',
            text: role === 'OUTPOST' ? 'LOAD HUB' : 'LOAD ZONE',
          });
          jumpBtn.addEventListener('click', () => {
            log(`Deploying ${id} (${scene})`);
            jumpTo(scene, id);
          });

          const thumbs = h('div', { class: 'dbgx-ag-dual-thumbs' });
          if (lm?.muralWebp) {
            thumbs.append(previewImg(assetUrl(lm.muralWebp), `${id} mural`));
          }
          if (floorSpec?.set) {
            thumbs.append(previewImg(assetUrl(`textures/${floorSpec.set}_color.webp`), `${id} floor PBR`));
          }

          return h(
            'div',
            { class: 'dbgx-ag-card' },
            h(
              'div',
              { class: 'dbg-card-head' },
              chip(`I-${inst.installment} ${role}`, role === 'FINALE' ? 'warn' : 'type'),
              chip(ts.whiteMode ? 'HIGH-KEY' : 'NOIR', ts.whiteMode ? 'live' : 'muted-chip'),
              jumpBtn,
            ),
            thumbs,
            h('div', { class: 'dbgx-ag-title', text: `${ts.label} (${id})` }),
            h('div', { class: 'dbg-card-head' }, swatchBar(ts)),
            h('div', { class: 'dbgx-ag-hexes', text: hexes.join(' · ') }),
            h('div', {
              class: 'dbgx-ag-meta',
              text: `FLOOR: ${floorSpec?.set ?? '—'} (${ts.floorMode}) | WALL: ${wallSet} (${ts.wallMode}) | LANDMARK: ${lmFile} | PROPS: ${props.length} slots`,
            }),
          );
        },
      });
    }
  }

  // 2. MURALS (7)
  for (const [file, tids] of [...muralTilesets.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    items.push({
      category: 'MURALS',
      searchText: `${file} ${tids.join(' ')} mural webp`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbg-card-head' }, chip('MURAL', 'type'), chip('WEBP', 'muted-chip')),
          previewImg(assetUrl(`murals/${file}`), file),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/murals/${file}\nAssigned (${tids.length}): ${tids.join(', ')}`,
          }),
        ),
    });
  }

  // 3. TEXTURES (24 sets: 20 SURFACES + 4 ph_extra_*)
  const allTextureEntries: { id: string; tile: number; bytesLabel: string; note?: string }[] = [
    ...Object.entries(SURFACES).map(([id, spec]) => ({
      id,
      tile: spec.tile,
      bytesLabel: `${(spec.bytes / 1024).toFixed(0)} KB`,
    })),
    ...EXTRA_TEXTURES.map((e) => ({
      id: e.id,
      tile: e.tile,
      bytesLabel: '1K WebP',
      note: e.note,
    })),
  ].sort((a, b) => a.id.localeCompare(b.id));

  for (const tex of allTextureEntries) {
    const fl = floorUsage.get(tex.id) ?? [];
    const wl = wallUsage.get(tex.id) ?? [];
    const usage = [
      fl.length ? `Floor: ${fl.join(', ')}` : '',
      wl.length ? `Wall: ${wl.join(', ')}` : '',
      !fl.length && !wl.length ? (tex.note ?? 'Kit / architectural surface') : '',
    ]
      .filter(Boolean)
      .join(' | ');

    items.push({
      category: 'TEXTURES',
      searchText: `${tex.id} ${usage} pbr texture color normal orm`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('PBR SET', 'type'),
            chip(`${tex.tile}m`, 'muted-chip'),
            chip(tex.bytesLabel, 'muted-chip'),
          ),
          previewImg(assetUrl(`textures/${tex.id}_color.webp`), `${tex.id} color map`),
          h('div', { class: 'dbgx-ag-title', text: tex.id }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Maps: color / normal / orm\n${usage}`,
          }),
        ),
    });
  }

  // 4. ENEMIES (17)
  for (const [id, spec] of Object.entries(ENEMY_ARCHETYPE_GLBS).sort(([a], [b]) => a.localeCompare(b))) {
    items.push({
      category: 'ENEMIES',
      searchText: `${id} ${spec.filename} ${spec.role} enemy glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('ENEMY GLB', 'type'),
            chip(spec.role.toUpperCase(), 'live'),
            chip(`${spec.targetHeight.toFixed(2)}m`, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: spec.filename }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Archetype: ${id}\nPath: ${spec.path}`,
          }),
        ),
    });
  }

  // 5. BOSSES (6)
  const bossEntries = [
    ...([1, 2, 3, 4, 5] as InstallmentIndex[]).map((inst) => ({
      spec: bossSpecForInstallment(inst),
      stage: `Installment ${inst}`,
    })),
    { spec: bossSpecForTileset('wet_room_finale'), stage: 'Installment V Finale' },
  ];
  for (const { spec, stage } of bossEntries) {
    const file = spec.glbPath.split('/').pop() ?? spec.id;
    const accent = hexCss(spec.accentColor);
    const bar = h('div', { class: 'dbgx-ag-accent-bar' });
    bar.style.background = accent;
    items.push({
      category: 'BOSSES',
      searchText: `${file} ${spec.title} ${stage} ${accent} boss glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          bar.cloneNode(true),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('BOSS GLB', 'warn'),
            chip(`${spec.targetHeight.toFixed(2)}m`, 'muted-chip'),
            chip(accent, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: `${spec.title} (${file})` }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Stage: ${stage}\nPath: /assets/bosses/${file}`,
          }),
        ),
    });
  }

  // 6. WEAPONS (5)
  for (const [wc, spec] of Object.entries(WEAPON_GLBS)) {
    const file = spec.glb.split('/').pop() ?? spec.glb;
    items.push({
      category: 'WEAPONS',
      searchText: `${wc} ${spec.label} ${file} weapon glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h('div', { class: 'dbg-card-head' }, chip('WEAPON GLB', 'type'), chip(wc.toUpperCase(), 'live')),
          h('div', { class: 'dbgx-ag-title', text: `${spec.label} (${file})` }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Class: ${wc} | Grip: [${spec.gripOffset.join(', ')}]\nPath: ${spec.glb}`,
          }),
        ),
    });
  }

  // 7. LANDMARKS (22)
  const allLandmarks = new Set<string>([...landmarkTilesets.keys(), ...EXTRA_LANDMARKS]);
  for (const file of [...allLandmarks].sort((a, b) => a.localeCompare(b))) {
    const tids = landmarkTilesets.get(file) ?? [];
    items.push({
      category: 'LANDMARKS',
      searchText: `${file} ${tids.join(' ')} landmark glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('LANDMARK GLB', 'type'),
            chip(tids.length ? `${tids.length} TILESET(S)` : 'SUPPLEMENTAL', 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/landmarks/${file}\n${tids.length ? `Assigned: ${tids.join(', ')}` : 'Supplemental architectural landmark'}`,
          }),
        ),
    });
  }

  // 8. PROPS (34: 26 Poly Haven CC0 + 8 Sci-Fi Custom)
  const propSlots = new Map<string, Set<string>>();
  for (const tid of TILESET_IDS) {
    for (const [slot, propId] of propSpecsFor(TILESETS[tid])) {
      const file = `${propId}.glb`;
      const set = propSlots.get(file) ?? new Set<string>();
      set.add(slot);
      propSlots.set(file, set);
    }
  }
  const allProps = new Set<string>([...propSlots.keys(), ...SCIFI_PROPS]);
  for (const file of [...allProps].sort((a, b) => a.localeCompare(b))) {
    const slots = [...(propSlots.get(file) ?? [])];
    const family = file.startsWith('ph_') ? 'POLY HAVEN CC0' : 'SCI-FI CUSTOM';
    items.push({
      category: 'PROPS',
      searchText: `${file} ${family} ${slots.join(' ')} prop glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h('div', { class: 'dbg-card-head' }, chip('PROP GLB', 'type'), chip(family, 'muted-chip')),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/props/${file}\n${slots.length ? `Slots: ${slots.join(', ')}` : 'Standalone sci-fi kit prop'}`,
          }),
        ),
    });
  }

  return items;
}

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

  const pillBar = h('div', { class: 'dbgx-ag-pills', role: 'group', 'aria-label': 'Asset category filter' });
  const pillBtns = new Map<GalleryCategory, HTMLButtonElement>();
  const summary = h('span', { class: 'muted small mono' });
  const grid = h('div', { class: 'dbgx-ag-grid' });

  const render = () => {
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
    'Filter tilesets, murals, PBR textures, GLBs, hexes...',
    (v) => {
      query = v;
      render();
    },
    'dbg-asset-gallery-search',
  );

  const el = section(
    h('h4', { class: 'dbg-group-title', text: 'SECTOR ZERO // VISUAL ASSET GALLERY' }),
    pillBar,
    toolbar(search, summary),
    grid,
  );
  el.dataset.testid = 'dbg-asset-gallery';
  render();
  return { el };
};
