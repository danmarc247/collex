/**
 * Debug tab: ASSET GALLERY (read-only visual & telemetry catalog).
 *
 * Interactive Swiss monochrome gallery of Sector Zero assets:
 *  - 21 Tilesets (5 Outposts + 16 Zones across 5 Installments) with palette swatches, mural & floor previews
 *  - 7 Bespoke WebP Murals (/assets/murals/*.webp)
 *  - 91 Scanned CC0 PBR Texture Sets (/assets/textures/*_color.webp, 273 maps)
 *  - 14 Character & Rig GLBs (/assets/characters/*.glb)
 *  - 29 Enemy Archetypes, 6 Installment Bosses, 9 Weapons, 30 Landmarks, and 103 Environment Props
 */
import { getAssetMemoryStats } from '../../../engine/assets/loader';
import { ANIMS, CHARACTERS, SURFACES, type SurfaceId } from '../../../engine/assets/manifest';
import { bossSpecForInstallment, bossSpecForTileset } from '../../view/actors/bossModels';
import { ENEMY_ARCHETYPE_GLBS, type EnemyRole } from '../../view/actors/enemyModels';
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
  | 'ALL'
  | 'TILESETS'
  | 'MURALS'
  | 'TEXTURES'
  | 'CHARACTERS'
  | 'ENEMIES'
  | 'BOSSES'
  | 'WEAPONS'
  | 'LANDMARKS'
  | 'PROPS';

const CATEGORIES: readonly GalleryCategory[] = [
  'ALL',
  'TILESETS',
  'MURALS',
  'TEXTURES',
  'CHARACTERS',
  'ENEMIES',
  'BOSSES',
  'WEAPONS',
  'LANDMARKS',
  'PROPS',
];

const EXTRA_TEXTURES: readonly { id: string; tile: string; bytesLabel: string; note: string }[] = [
  {
    id: 'acg_b8_Asphalt010',
    tile: 'custom',
    bytesLabel: '990 KB',
    note: 'Supplemental ambientCG asphalt scan (B8)',
  },
  {
    id: 'acg_b8_Asphalt011',
    tile: 'custom',
    bytesLabel: '1024 KB',
    note: 'Supplemental ambientCG asphalt scan (B8)',
  },
  {
    id: 'acg_b8_Concrete030',
    tile: 'custom',
    bytesLabel: '493 KB',
    note: 'Supplemental ambientCG concrete scan (B8)',
  },
  {
    id: 'acg_b8_Concrete031',
    tile: 'custom',
    bytesLabel: '582 KB',
    note: 'Supplemental ambientCG concrete scan (B8)',
  },
  {
    id: 'acg_b8_Metal028',
    tile: 'custom',
    bytesLabel: '673 KB',
    note: 'Supplemental ambientCG metal scan (B8)',
  },
  {
    id: 'acg_b8_Metal029',
    tile: 'custom',
    bytesLabel: '575 KB',
    note: 'Supplemental ambientCG metal scan (B8)',
  },
  {
    id: 'ph_b4_asphalt_03',
    tile: 'custom',
    bytesLabel: '756 KB',
    note: 'Supplemental Poly Haven asphalt scan (B4)',
  },
  {
    id: 'ph_b4_concrete_brick_wall_001',
    tile: 'custom',
    bytesLabel: '387 KB',
    note: 'Supplemental Poly Haven concrete brick scan (B4)',
  },
  {
    id: 'ph_b4_factory_brick',
    tile: 'custom',
    bytesLabel: '947 KB',
    note: 'Supplemental Poly Haven factory brick scan (B4)',
  },
  {
    id: 'ph_b4_rusty_corrugated_iron',
    tile: 'custom',
    bytesLabel: '150 KB',
    note: 'Supplemental Poly Haven corrugated iron scan (B4)',
  },
  {
    id: 'ph_b4_rusty_metal_02',
    tile: 'custom',
    bytesLabel: '331 KB',
    note: 'Supplemental Poly Haven rusty metal scan (B4)',
  },
  {
    id: 'ph_b4_stone_brick_wall_001',
    tile: 'custom',
    bytesLabel: '661 KB',
    note: 'Supplemental Poly Haven stone brick scan (B4)',
  },
  {
    id: 'ph_b8_anti_skid_tiles',
    tile: 'custom',
    bytesLabel: '226 KB',
    note: 'Supplemental Poly Haven anti-skid tile scan (B8)',
  },
  {
    id: 'ph_b8_anti_slip_concrete',
    tile: 'custom',
    bytesLabel: '666 KB',
    note: 'Supplemental Poly Haven anti-slip concrete scan (B8)',
  },
  {
    id: 'ph_b8_asbestos_sheet',
    tile: 'custom',
    bytesLabel: '187 KB',
    note: 'Supplemental Poly Haven corrugated sheet scan (B8)',
  },
  {
    id: 'ph_b8_asbestos_sheet_02',
    tile: 'custom',
    bytesLabel: '199 KB',
    note: 'Supplemental Poly Haven corrugated sheet scan (B8)',
  },
  {
    id: 'ph_b8_asphalt_04',
    tile: 'custom',
    bytesLabel: '630 KB',
    note: 'Supplemental Poly Haven asphalt scan (B8)',
  },
  {
    id: 'ph_b8_asphalt_05',
    tile: 'custom',
    bytesLabel: '882 KB',
    note: 'Supplemental Poly Haven asphalt scan (B8)',
  },
];

const EXTRA_CHARACTERS: readonly { filename: string; role: string; heightLabel: string; note: string }[] = [
  {
    filename: 'hero_k04_couture.glb',
    role: 'HERO RIG',
    heightLabel: '1.73m',
    note: 'Couture-sci-fi Unit K-04 hero GLB (ceramic visor, carapace coat, alloy pauldron)',
  },
  {
    filename: 'op_optics_tech.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Optics Lab Technician (gaffer station operator)',
  },
  {
    filename: 'op_quartermaster.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Quartermaster-09 (merchant station operator)',
  },
  {
    filename: 'op_telemetry_archivist.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Telemetry Archivist (supervisor station operator)',
  },
];

const EXTRA_ENEMIES: readonly { id: string; filename: string; role: EnemyRole; note: string }[] = [
  {
    id: 'grit_b2_boiler_drone',
    filename: 'grit_b2_boiler_drone.glb',
    role: 'drone',
    note: 'Riveted cast-iron pressure-vessel drone',
  },
  {
    id: 'grit_b2_cinder_sentinel',
    filename: 'grit_b2_cinder_sentinel.glb',
    role: 'standin',
    note: 'Concrete-and-rebar hooded sensor stalker',
  },
  {
    id: 'grit_b2_iron_leech',
    filename: 'grit_b2_iron_leech.glb',
    role: 'runner',
    note: 'Segmented corroded-steel crawler with hydraulic pincers',
  },
  {
    id: 'grit_b2_welder_husk',
    filename: 'grit_b2_welder_husk.glb',
    role: 'standin',
    note: 'Arc-welder automaton with gas tank backpack',
  },
  {
    id: 'grit_b3_ash_stalker',
    filename: 'grit_b3_ash_stalker.glb',
    role: 'runner',
    note: 'Soot-cloaked stalker with fractured faceplate & rebar lance',
  },
  {
    id: 'grit_b3_furnace_warden',
    filename: 'grit_b3_furnace_warden.glb',
    role: 'enforcer',
    note: 'Oxidized boiler-plate bruiser with chest furnace',
  },
  {
    id: 'grit_b3_rivet_hound',
    filename: 'grit_b3_rivet_hound.glb',
    role: 'runner',
    note: 'Low-slung quadrupedal scrap-iron hunter',
  },
  {
    id: 'grit_b3_wire_swarm',
    filename: 'grit_b3_wire_swarm.glb',
    role: 'drone',
    note: 'Rusted wire-frame strut & optical node swarm',
  },
  {
    id: 'grit_conduit_stalker',
    filename: 'grit_conduit_stalker.glb',
    role: 'runner',
    note: 'Wire-and-rebar stalker with exposed conduit spine',
  },
  {
    id: 'grit_rebar_juggernaut',
    filename: 'grit_rebar_juggernaut.glb',
    role: 'enforcer',
    note: 'Concrete-and-steel slab bruiser with rebar cage',
  },
  {
    id: 'grit_slag_crawler',
    filename: 'grit_slag_crawler.glb',
    role: 'runner',
    note: 'Low-slung corroded iron swarm crawler',
  },
  {
    id: 'grit_static_wraith',
    filename: 'grit_static_wraith.glb',
    role: 'heretic',
    note: 'Fractured monochrome wire-frame & tarp phantom',
  },
];

const EXTRA_WEAPONS: readonly { filename: string; weaponClass: string; label: string; note: string }[] = [
  {
    filename: 'grit_conduit_maul.glb',
    weaponClass: 'proptool',
    label: 'Conduit Maul',
    note: 'Heavy weighted steel conduit breaker/hammer',
  },
  {
    filename: 'grit_rebar_driver.glb',
    weaponClass: 'rifle',
    label: 'Rebar Driver',
    note: 'Heavy pneumatic rebar nail-driver rifle',
  },
  {
    filename: 'grit_rivet_scattergun.glb',
    weaponClass: 'shotgun',
    label: 'Rivet Scattergun',
    note: 'Twin-chamber industrial rivet scattergun',
  },
  {
    filename: 'grit_slag_cutter.glb',
    weaponClass: 'baton',
    label: 'Slag Cutter',
    note: 'Brutalist arc-slag lance/cutter',
  },
];

const EXTRA_LANDMARKS: readonly string[] = [
  'biome_finale_water_curb.glb',
  'biome_hub_terminal_bank.glb',
  'biome_violet_truss.glb',
  'grit_arch_bulkhead_door.glb',
  'grit_arch_buttress.glb',
  'grit_arch_catwalk_pylon.glb',
  'grit_arch_drain_culvert.glb',
  'grit_concrete_sluice.glb',
  'grit_rebar_obelisk.glb',
  'grit_transformer_bank.glb',
  'grit_ventilation_shaft.glb',
];

const EXTRA_PROPS: readonly string[] = [
  'grit_drop_coat_bundle.glb',
  'grit_drop_helmet_shell.glb',
  'grit_drop_pauldron_plate.glb',
  'grit_drop_relay_core.glb',
  'grit_noir_grate_hatch.glb',
  'grit_pickup_alloy_ingot.glb',
  'grit_pickup_cipher_module.glb',
  'grit_pickup_scrip_case.glb',
  'grit_pickup_stim_injector.glb',
  'grit_station_salvage_press.glb',
  'grit_station_supply_locker.glb',
  'grit_station_telemetry_rack.glb',
  'grit_station_workbench.glb',
  'ph_b4_crowbar_01.glb',
  'ph_b7_pipe_wrench.glb',
  'ph_b8_metal_jerrycan_green.glb',
  'ph_b8_modular_electricity_poles.glb',
  'ph_b8_old_military_compressor.glb',
  'ph_b8_plastic_crate_03.glb',
  'ph_b8_plastic_jerrycan.glb',
  'ph_b8_steel_frame_shelves_03.glb',
  'ph_b8_street_lamp_02.glb',
  'ph_fire_alarm.glb',
  'ph_korean_fire_extinguisher_01.glb',
  'ph_plastic_container.glb',
  'ph_security_camera_02.glb',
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
  if (tileset.id === 'projection_sanctuary') return 'ph_extra_ribbed_concrete_wall';
  if (tileset.id === 'corroded_noir') return 'ph_b7_chipped_concrete';
  if (tileset.id === 'subdeck_media') return 'ph_b5_concrete_wall_007';
  if (tileset.id === 'cyanotype_vault') return 'acg_b6_Concrete033';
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

  // 3. TEXTURES (91 sets: 73 SURFACES + 18 supplemental on-disk scans)
  const allTextureEntries: { id: string; tileLabel: string; bytesLabel: string; note?: string }[] = [
    ...Object.entries(SURFACES).map(([id, spec]) => ({
      id,
      tileLabel: `${spec.tile}m`,
      bytesLabel: `${(spec.bytes / 1024).toFixed(0)} KB`,
    })),
    ...EXTRA_TEXTURES.filter((e) => !(e.id in SURFACES)).map((e) => ({
      id: e.id,
      tileLabel: e.tile,
      bytesLabel: e.bytesLabel,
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
            chip(tex.tileLabel, 'muted-chip'),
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

  // 4. CHARACTERS (14: 9 base rigs + 1 anim bank + Unit K-04 + 3 Outpost operators)
  const characterEntries: { filename: string; role: string; metaChip: string; detail: string }[] = [
    ...Object.entries(CHARACTERS).map(([id, spec]) => ({
      filename: spec.file.split('/').pop() ?? `${id}.glb`,
      role: id.toUpperCase(),
      metaChip: `${spec.height.toFixed(2)}m`,
      detail: `Base humanoid skeletal rig (${spec.anim} anim bank)`,
    })),
    ...Object.entries(ANIMS).map(([id, spec]) => ({
      filename: spec.file.split('/').pop() ?? `anim_${id}.glb`,
      role: 'ANIM BANK',
      metaChip: `${spec.clips.length} CLIPS`,
      detail: `Shared skeletal animation bank (${id})`,
    })),
    ...EXTRA_CHARACTERS.map((c) => ({
      filename: c.filename,
      role: c.role,
      metaChip: c.heightLabel,
      detail: c.note,
    })),
  ].sort((a, b) => a.filename.localeCompare(b.filename));

  for (const ch of characterEntries) {
    items.push({
      category: 'CHARACTERS',
      searchText: `${ch.filename} ${ch.role} ${ch.metaChip} ${ch.detail} character rig glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('CHAR GLB', 'type'),
            chip(ch.role, 'live'),
            chip(ch.metaChip, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: ch.filename }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/characters/${ch.filename}\n${ch.detail}`,
          }),
        ),
    });
  }

  // 5. ENEMIES (29: 17 biome-mapped + 12 grit reserve)
  const enemyEntries: {
    id: string;
    filename: string;
    path: string;
    role: EnemyRole;
    heightLabel: string;
    note: string;
  }[] = [
    ...Object.entries(ENEMY_ARCHETYPE_GLBS).map(([id, spec]) => ({
      id,
      filename: spec.filename,
      path: spec.path,
      role: spec.role,
      heightLabel: `${spec.targetHeight.toFixed(2)}m`,
      note: `Archetype: ${id}`,
    })),
    ...EXTRA_ENEMIES.filter((e) => !(e.id in ENEMY_ARCHETYPE_GLBS)).map((e) => ({
      id: e.id,
      filename: e.filename,
      path: `/assets/enemies/${e.filename}`,
      role: e.role,
      heightLabel: 'RESERVE',
      note: e.note,
    })),
  ].sort((a, b) => a.filename.localeCompare(b.filename));

  for (const enemy of enemyEntries) {
    items.push({
      category: 'ENEMIES',
      searchText: `${enemy.id} ${enemy.filename} ${enemy.role} ${enemy.note} enemy glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('ENEMY GLB', 'type'),
            chip(enemy.role.toUpperCase(), 'live'),
            chip(enemy.heightLabel, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: enemy.filename }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `${enemy.note}\nPath: ${enemy.path}`,
          }),
        ),
    });
  }

  // 6. BOSSES (6)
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

  // 7. WEAPONS (9: 5 core class GLBs + 4 grit hardware GLBs)
  const seenWeapons = new Set<string>();
  const weaponEntries: { file: string; wc: string; label: string; meta: string; path: string }[] = [];
  for (const [wc, spec] of Object.entries(WEAPON_GLBS)) {
    const file = spec.glb.split('/').pop() ?? spec.glb;
    seenWeapons.add(file);
    weaponEntries.push({
      file,
      wc,
      label: spec.label,
      meta: `Class: ${wc} | Grip: [${spec.gripOffset.join(', ')}]`,
      path: spec.glb,
    });
  }
  for (const w of EXTRA_WEAPONS) {
    if (seenWeapons.has(w.filename)) continue;
    weaponEntries.push({
      file: w.filename,
      wc: w.weaponClass,
      label: w.label,
      meta: `Class: ${w.weaponClass} | ${w.note}`,
      path: `/assets/weapons/${w.filename}`,
    });
  }
  for (const weapon of weaponEntries.sort((a, b) => a.file.localeCompare(b.file))) {
    items.push({
      category: 'WEAPONS',
      searchText: `${weapon.wc} ${weapon.label} ${weapon.file} ${weapon.meta} weapon glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('WEAPON GLB', 'type'),
            chip(weapon.wc.toUpperCase(), 'live'),
          ),
          h('div', { class: 'dbgx-ag-title', text: `${weapon.label} (${weapon.file})` }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `${weapon.meta}\nPath: ${weapon.path}`,
          }),
        ),
    });
  }

  // 8. LANDMARKS (30: 19 tileset-assigned + 11 supplemental/grit GLBs)
  const allLandmarks = new Set<string>([...landmarkTilesets.keys(), ...EXTRA_LANDMARKS]);
  for (const file of [...allLandmarks].sort((a, b) => a.localeCompare(b))) {
    const tids = landmarkTilesets.get(file) ?? [];
    const fallbackKind = file.startsWith('grit_')
      ? 'Grit architectural landmark'
      : 'Supplemental architectural landmark';
    items.push({
      category: 'LANDMARKS',
      searchText: `${file} ${tids.join(' ')} ${fallbackKind} landmark glb`.toLowerCase(),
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
            text: `Path: /assets/landmarks/${file}\n${tids.length ? `Assigned: ${tids.join(', ')}` : fallbackKind}`,
          }),
        ),
    });
  }

  // 9. PROPS (103: 75 Poly Haven CC0 + 20 Grit Industrial + 8 Sci-Fi Custom)
  const propSlots = new Map<string, Set<string>>();
  for (const tid of TILESET_IDS) {
    for (const [slot, propId] of propSpecsFor(TILESETS[tid])) {
      const file = `${propId}.glb`;
      const set = propSlots.get(file) ?? new Set<string>();
      set.add(slot);
      propSlots.set(file, set);
    }
  }
  const allProps = new Set<string>([...propSlots.keys(), ...EXTRA_PROPS]);
  for (const file of [...allProps].sort((a, b) => a.localeCompare(b))) {
    const slots = [...(propSlots.get(file) ?? [])];
    const family = file.startsWith('ph_')
      ? 'POLY HAVEN CC0'
      : file.startsWith('grit_')
        ? 'GRIT INDUSTRIAL'
        : 'SCI-FI CUSTOM';
    const standaloneNote = file.startsWith('grit_drop_')
      ? 'Armor / equipment drop GLB'
      : file.startsWith('grit_pickup_')
        ? 'Loot / pickup GLB'
        : file.startsWith('grit_station_')
          ? 'Outpost station console GLB'
          : file.startsWith('grit_')
            ? 'Industrial noir architectural prop'
            : file.startsWith('ph_')
              ? 'Standalone Poly Haven CC0 prop'
              : 'Standalone sci-fi kit prop';
    items.push({
      category: 'PROPS',
      searchText: `${file} ${family} ${slots.join(' ')} ${standaloneNote} prop glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h('div', { class: 'dbg-card-head' }, chip('PROP GLB', 'type'), chip(family, 'muted-chip')),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/props/${file}\n${slots.length ? `Slots: ${slots.join(', ')}` : standaloneNote}`,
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
    'Filter tilesets, murals, PBR textures, characters, GLBs, hexes...',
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
