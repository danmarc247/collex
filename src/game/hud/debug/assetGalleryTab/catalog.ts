import { SURFACES } from '../../../../engine/assets/manifest';
import { TILESET_FLOOR } from '../../../view/level/floor/floorSurfaces';
import { TILESET_LANDMARKS } from '../../../view/level/murals';
import { propSpecsFor } from '../../../view/level/props/tilesetProps';
import {
  SECTORS,
  TILESET_IDS,
  TILESETS,
  type TilesetId,
  type TilesetSpec,
} from '../../../view/level/tilesets';
import { wallSurfaceFor } from '../../../view/level/walls/wallSurface';
import { h } from '../../dom';
import { chip } from '../ui';
import { type GalleryItem, hexCss } from './categories';
import { appendModels } from './models';

function assetUrl(relPath: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}assets/${relPath.replace(/^\/?assets\//, '')}`;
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

export function buildCatalog(log: (msg: string) => void): GalleryItem[] {
  const items: GalleryItem[] = [];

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

  // 1. TILESETS
  for (const group of SECTORS) {
    const entries: { id: TilesetId; role: 'OUTPOST' | 'ZONE' | 'FINALE' }[] = [
      { id: group.hub, role: 'OUTPOST' },
      ...group.zones.map((z) => ({ id: z, role: 'ZONE' as const })),
      ...(group.finale ? [{ id: group.finale, role: 'FINALE' as const }] : []),
    ];
    for (const { id, role } of entries) {
      const ts = TILESETS[id];
      const floorSpec = TILESET_FLOOR[id];
      const wallSet = wallSurfaceFor(ts);
      const lm = TILESET_LANDMARKS[id];
      const lmFile = lm?.landmarkGlb.split('/').pop() ?? '—';
      const props = propSpecsFor(ts);
      const hexes = [ts.bgColor, ts.floorTint, ts.wallTint, ts.primaryAccent, ts.secondaryAccent].map(hexCss);
      const scene =
        role === 'OUTPOST'
          ? 'hub'
          : group.sector === 1
            ? 'tenement'
            : group.sector === 2
              ? 'foundry'
              : 'stacks';
      const searchText = [
        id,
        ts.label,
        group.name,
        role,
        floorSpec?.set,
        ts.floorMode,
        wallSet,
        ts.wallMode,
        lmFile,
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
          if (floorSpec?.set) {
            thumbs.append(previewImg(assetUrl(SURFACES[floorSpec.set].color), `${id} floor PBR`));
          }

          return h(
            'div',
            { class: 'dbgx-ag-card' },
            h(
              'div',
              { class: 'dbg-card-head' },
              chip(`S-${group.sector} ${role}`, role === 'FINALE' ? 'warn' : 'type'),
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

  const allTextureEntries = Object.entries(SURFACES)
    .map(([id, spec]) => ({
      id,
      color: spec.color,
      tileLabel: `${spec.tile}m`,
      bytesLabel: `${(spec.bytes / 1024).toFixed(0)} KB`,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const tex of allTextureEntries) {
    const fl = floorUsage.get(tex.id) ?? [];
    const wl = wallUsage.get(tex.id) ?? [];
    const usage = [
      fl.length ? `Floor: ${fl.join(', ')}` : '',
      wl.length ? `Wall: ${wl.join(', ')}` : '',
      !fl.length && !wl.length ? 'Kit / architectural surface' : '',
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
            chip(tex.tileLabel, 'muted-chip'),
            chip(tex.bytesLabel, 'muted-chip'),
          ),
          previewImg(assetUrl(tex.color), `${tex.id} color map`),
          h('div', { class: 'dbgx-ag-title', text: tex.id }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Maps: color / normal / orm\n${usage}`,
          }),
        ),
    });
  }

  appendModels(items);

  return items;
}
