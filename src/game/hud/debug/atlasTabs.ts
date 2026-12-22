/**
 * Debug tabs moved out of debugAtlas.ts unchanged: 16 TILESETS, 5 OUTPOSTS, ENEMY ECOLOGY and
 * TEXTURES & SHADERS. Static catalogues built from game data; no per-frame work.
 */

import { SURFACES } from '../../../engine/assets/manifest';
import { applyGradeCpu } from '../../../engine/grade';
import { TILESET_ECOLOGIES } from '../../../sim/enemies/ecology';
import { GRADES } from '../../view/level/grades';
import { SECTORS, TILESETS, type TilesetId, type TilesetSpec } from '../../view/level/tilesets';
import { h } from '../dom';
import type { DebugTabMount } from './types';

const hexCss = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

function swatchRow(ts: TilesetSpec): HTMLElement {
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

function gradeSwatches(ts: TilesetSpec) {
  const grade = GRADES[ts.id];
  const group = h('span', { class: 'dbg-swatches', title: 'Grade on linear grey at 0.02, 0.18 and 0.9' });
  for (const level of [0.02, 0.18, 0.9]) {
    const patch = h('span', { class: 'dbg-swatch' });
    const rgb = applyGradeCpu([level, level, level], grade);
    patch.style.backgroundColor = `color(srgb-linear ${rgb.join(' ')})`;
    group.append(patch);
  }
  return group;
}

function jumpTo(scene: string, tileset: TilesetId): void {
  const params = new URLSearchParams(window.location.search);
  params.set('scene', scene);
  params.set('tileset', tileset);
  window.location.search = params.toString();
}

function renderTilesetsTab(): HTMLElement {
  const wrap = h('div', { class: 'dbg-section' });
  for (const group of SECTORS) {
    wrap.append(h('h4', { class: 'dbg-group-title', text: group.name }));
    const list = [...group.zones, ...(group.finale ? [group.finale] : [])];
    for (const id of list) {
      const ts = TILESETS[id];
      const scene = group.sector === 1 ? 'tenement' : group.sector === 2 ? 'foundry' : 'stacks';
      const btn = h('button', { type: 'button', class: 'dbg-jump', text: 'LOAD ZONE' });
      btn.addEventListener('click', () => jumpTo(scene, id));
      const row = h(
        'div',
        { class: 'dbg-card' },
        h(
          'div',
          { class: 'dbg-card-head' },
          h('strong', { text: `${ts.label} (${id})` }),
          swatchRow(ts),
          gradeSwatches(ts),
          h('span', { class: 'dbg-badge live', text: 'SHADERS LIVE' }),
          h('span', { class: 'dbg-badge wip', text: 'PROPS: COMING SOON' }),
          btn,
        ),
        h('div', {
          class: 'muted small mono',
          text: `floor:${ts.floorMode} | wall:${ts.wallMode} | chasm:${ts.chasmMode} | enemy:${ts.enemyTreatment} | mode:${ts.whiteMode ? 'HIGH-KEY WHITE' : 'NOIR'}`,
        }),
      );
      wrap.append(row);
    }
  }
  return wrap;
}

function renderHubsTab(): HTMLElement {
  const wrap = h('div', { class: 'dbg-section' });
  wrap.append(h('h4', { class: 'dbg-group-title', text: '5 SECTOR OUTPOST VARIANTS (OUTPOST-04)' }));
  for (const group of SECTORS) {
    const ts = TILESETS[group.hub];
    const btn = h('button', { type: 'button', class: 'dbg-jump', text: 'LOAD HUB' });
    btn.addEventListener('click', () => jumpTo('hub', group.hub));
    wrap.append(
      h(
        'div',
        { class: 'dbg-card' },
        h(
          'div',
          { class: 'dbg-card-head' },
          h('strong', { text: `${ts.label} (${group.hub})` }),
          swatchRow(ts),
          gradeSwatches(ts),
          h('span', { class: 'dbg-badge live', text: 'LIVE' }),
          btn,
        ),
        h('div', {
          class: 'muted small mono',
          text: `Paired with ${group.name} | floor:${ts.floorMode} | wall:${ts.wallMode} | chasm:${ts.chasmMode}`,
        }),
      ),
    );
  }
  return wrap;
}

function renderEnemiesTab(): HTMLElement {
  const wrap = h('div', { class: 'dbg-section' });
  wrap.append(
    h('p', {
      class: 'muted small',
      text: 'Each of the 16 Zone tilesets owns 5 scale/pack tiers: Swarm (10-30), Core (3-5), Heavy Solo (1), Rare Elite (1, 1.52x+ filigree), Super-Large Boss (1, 2.45x+ Rorschach crown).',
    }),
  );
  for (const [id, eco] of Object.entries(TILESET_ECOLOGIES)) {
    const ts = TILESETS[id as TilesetId];
    wrap.append(
      h(
        'div',
        { class: 'dbg-card' },
        h(
          'div',
          { class: 'dbg-card-head' },
          h('strong', { text: ts?.label ?? id }),
          h('span', { class: 'dbg-badge live', text: `BOSS: ${eco.boss.name}` }),
          h('span', { class: 'dbg-badge wip', text: 'SWARM MESHES: COMING SOON' }),
        ),
        h('div', {
          class: 'muted small mono',
          text: `SWARM (${eco.swarm.length}): ${eco.swarm.map((s) => `${s.name} [${s.packMin}-${s.packMax}]`).join(', ')}`,
        }),
        h('div', {
          class: 'muted small mono',
          text: `CORE (${eco.core.length}): ${eco.core.map((s) => `${s.name} [${s.packMin}-${s.packMax}]`).join(', ')}`,
        }),
        h('div', {
          class: 'muted small mono',
          text: `HEAVY SOLO (${eco.heavy.length}): ${eco.heavy.map((s) => s.name).join(', ')} | ELITES (${eco.elite.length}): ${eco.elite.map((s) => s.name).join(', ')}`,
        }),
      ),
    );
  }
  return wrap;
}

function renderAssetsTab(): HTMLElement {
  const wrap = h('div', { class: 'dbg-section' });
  wrap.append(h('h4', { class: 'dbg-group-title', text: 'CC0 PBR SURFACE SETS (public/assets/textures/)' }));
  for (const [id, spec] of Object.entries(SURFACES)) {
    wrap.append(
      h(
        'div',
        { class: 'dbg-card' },
        h('strong', { text: id }),
        h('span', {
          class: 'muted small mono',
          text: `  tile: ${spec.tile}m  |  maps: color / orm / normal  [LIVE]`,
        }),
      ),
    );
  }
  wrap.append(h('h4', { class: 'dbg-group-title', text: 'TSL SHADER PIPELINES & AUDIO' }));
  const items: [string, string][] = [
    ['Title Splintered-Web 3D Sculpture', 'LIVE'],
    ['Regional Hex Floor Shaders (14 modes)', 'LIVE'],
    ['Regional Hex Wall Projection & Wireframe Shaders (14 modes)', 'LIVE'],
    ['Portal Concentric Grainy Vortex Shader', 'LIVE'],
    ['Enemy Horizontal Scan-Band Shear + Filigree + Medusa Drones', 'LIVE'],
    ['Couture-Sci-Fi Unit K-04 + Acoustic Sonic Pole-Cannon', 'LIVE'],
    ['BVH Accelerated Mesh Collisions (three-mesh-bvh)', 'LIVE'],
    ['WebGPU Batched Particles (three.quarks/webgpu)', 'LIVE'],
    ['Physical WebGPU Daylight Atmosphere (native r187)', 'LIVE'],
    ['GPU/CPU Telemetry Overlay (stats-gl) & Event Bus (nanoevents)', 'LIVE'],
    ['Owner Music, One Loop per Slot, 41 Slots (public/music/*.mp3)', 'LIVE (awaiting owner MP3s)'],
    ['Per-Tileset Bespoke Furniture & Voronoi Coral Sculptures', 'COMING SOON'],
    ['Bespoke Teleport Warp Screen-Space Shader + Warp SFX', 'COMING SOON'],
  ];
  for (const [name, status] of items) {
    wrap.append(
      h(
        'div',
        { class: 'dbg-card dbg-card-head' },
        h('span', { text: name }),
        h('span', { class: `dbg-badge ${status.startsWith('LIVE') ? 'live' : 'wip'}`, text: status }),
      ),
    );
  }
  return wrap;
}

export const mountTilesetsTab: DebugTabMount = () => ({ el: renderTilesetsTab() });
export const mountHubsTab: DebugTabMount = () => ({ el: renderHubsTab() });
export const mountEnemiesTab: DebugTabMount = () => ({ el: renderEnemiesTab() });
export const mountAssetsTab: DebugTabMount = () => ({ el: renderAssetsTab() });
