/**
 * WIP Debug & World Atlas Inspector (`[DBG]` button / `F9`).
 *
 * Clinical Swiss monochrome overlay listing live build & player telemetry, all 5 Installments,
 * all 16 regional Zone tilesets + 5 Hub variants with color-palette swatches and one-click jumps,
 * the complete 5-tier enemy ecology, all PBR textures/shaders, and a local MP3 loop auditioner.
 */
import { BUILD_LABEL } from '../../build';
import { SURFACES } from '../../engine/assets/manifest';
import { createMusicPlayer } from '../../engine/audio/musicPlayer';
import { TILESET_ECOLOGIES } from '../../sim/enemies/ecology';
import { worldToHex } from '../../sim/hex';
import { INSTALLMENTS, TILESETS, type TilesetId, type TilesetSpec } from '../view/level/tilesets';
import { createDialog } from './dialog';
import { h, setText } from './dom';
import type { HudState } from './state';

type DebugTab = 'state' | 'tilesets' | 'hubs' | 'enemies' | 'assets';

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

function jumpTo(scene: string, tileset: TilesetId): void {
  const params = new URLSearchParams(window.location.search);
  params.set('scene', scene);
  params.set('tileset', tileset);
  window.location.search = params.toString();
}

export function createDebugAtlas() {
  const dialog = createDialog({
    title: `COLLEX // WIP ATLAS & DEBUG (${BUILD_LABEL})`,
    testid: 'debug-atlas',
    cls: 'dlg-debug',
    labelId: 'dlg-debug-title',
  });

  const music = createMusicPlayer();
  let activeTab: DebugTab = 'state';
  let open = false;
  let lastState: HudState | null = null;

  const tabs: readonly [DebugTab, string][] = [
    ['state', 'LIVE STATE'],
    ['tilesets', '16 TILESETS'],
    ['hubs', '5 HUBS'],
    ['enemies', 'ENEMY ECOLOGY'],
    ['assets', 'TEXTURES & SHADERS'],
  ];

  const tabBar = h('div', { class: 'dbg-tabs' });
  const tabBtns = new Map<DebugTab, HTMLButtonElement>();
  const content = h('div', { class: 'dbg-content' });

  for (const [id, label] of tabs) {
    const b = h('button', { type: 'button', class: 'dbg-tab', text: label });
    b.addEventListener('click', () => {
      activeTab = id;
      renderTab();
    });
    tabBtns.set(id, b);
    tabBar.append(b);
  }

  const closeBtn = h('button', { type: 'button', class: 'btn', text: 'CLOSE [ESC]' });
  closeBtn.addEventListener('click', () => setOpen(false));
  dialog.header.append(closeBtn);
  dialog.body.append(tabBar, content);
  dialog.setOpen(false);

  // Live fields updated without rebuilding DOM on the Live State tab.
  const livePos = h('span', { class: 'mono' });
  const liveScene = h('span', { class: 'mono' });
  const liveStats = h('span', { class: 'mono' });
  const liveTrack = h('span', { class: 'mono', text: music.currentTrack() });

  function renderStateTab(): HTMLElement {
    const box = h('div', { class: 'dbg-section' });
    const grid = h(
      'div',
      { class: 'dbg-kv' },
      h('div', { text: 'BUILD' }),
      h('div', { class: 'mono', text: BUILD_LABEL }),
      h('div', { text: 'ACTIVE ZONE' }),
      liveScene,
      h('div', { text: 'PLAYER HEX / WORLD' }),
      livePos,
      h('div', { text: 'TELEMETRY' }),
      liveStats,
      h('div', { text: 'MP3 LOOP TRACK' }),
      liveTrack,
    );

    // Local MP3 loop auditioner (zero bundled music — plays owner's own MP3 files!).
    const fileInput = h('input', { type: 'file', accept: 'audio/mpeg,audio/mp3,audio/*', class: 'dbg-file' });
    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      void music.loadLocalFile(f).then((lbl) => setText(liveTrack, lbl));
    });
    const stopBtn = h('button', { type: 'button', class: 'btn', text: 'STOP LOOP' });
    stopBtn.addEventListener('click', () => {
      music.stop();
      setText(liveTrack, music.currentTrack());
    });
    const musicRow = h(
      'div',
      { class: 'dbg-music-row' },
      h('span', {
        class: 'muted small',
        text: 'MP3 LOOP ENGINE (drop .mp3 in public/music/ or audition local file):',
      }),
      fileInput,
      stopBtn,
    );

    const statusList = h(
      'ul',
      { class: 'dbg-roadmap' },
      h('li', {
        text: '[DONE] True Odd-R Hexagonal Engine (coords, 6-dir nav, circle-vs-hex collision, 3D hex geometry, circular radar)',
      }),
      h('li', {
        text: '[DONE] Swiss Monochrome Design System (Inter, IBM Plex Mono, Newsreader, waveform glyphs, redaction pills)',
      }),
      h('li', { text: '[DONE] Live 3D Splintered-Web Title Sculpture + Zone Entry Architectural Fly-By' }),
      h('li', {
        text: '[DONE] 16 Regional Hex Tilesets + 5 Installment Hubs + 5-Level Detail Options (Minimal -> Ultra High)',
      }),
      h('li', {
        text: '[DONE] 5-Tier Enemy Ecology Registry + Sheared/Filigree/Medusa/Rorschach Boss Ornaments + Portal Vortex',
      }),
      h('li', {
        text: '[COMING SOON] Bespoke per-tileset furniture GLBs, 10-30 instanced swarm creatures, Cortex Walkers & CRT Automatons',
      }),
      h('li', { text: '[COMING SOON] Owner MP3 loop library in public/music/ (engine ready now)' }),
    );
    box.append(grid, musicRow, h('h4', { text: 'PROJECT PROGRESS' }), statusList);
    return box;
  }

  function renderTilesetsTab(): HTMLElement {
    const wrap = h('div', { class: 'dbg-section' });
    for (const inst of INSTALLMENTS) {
      wrap.append(h('h4', { class: 'dbg-group-title', text: inst.name }));
      const list = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const id of list) {
        const ts = TILESETS[id];
        const scene = inst.installment === 1 ? 'tenement' : inst.installment === 2 ? 'foundry' : 'stacks';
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
    wrap.append(h('h4', { class: 'dbg-group-title', text: '5 INSTALLMENT HUB VARIANTS (GREENROOM-04)' }));
    for (const inst of INSTALLMENTS) {
      const ts = TILESETS[inst.hub];
      const btn = h('button', { type: 'button', class: 'dbg-jump', text: 'LOAD HUB' });
      btn.addEventListener('click', () => jumpTo('hub', inst.hub));
      wrap.append(
        h(
          'div',
          { class: 'dbg-card' },
          h(
            'div',
            { class: 'dbg-card-head' },
            h('strong', { text: `${ts.label} (${inst.hub})` }),
            swatchRow(ts),
            h('span', { class: 'dbg-badge live', text: 'LIVE' }),
            btn,
          ),
          h('div', {
            class: 'muted small mono',
            text: `Paired with ${inst.name} | floor:${ts.floorMode} | wall:${ts.wallMode} | chasm:${ts.chasmMode}`,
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
    wrap.append(
      h('h4', { class: 'dbg-group-title', text: 'CC0 PBR SURFACE SETS (public/assets/textures/)' }),
    );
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
      ['Regional Chasm Skyboxes & Mullion Lightboxes (8 modes)', 'LIVE'],
      ['Portal Concentric Grainy Vortex Shader', 'LIVE'],
      ['Enemy Horizontal Scan-Band Shear + Filigree + Medusa Drones', 'LIVE'],
      ['Owner MP3 Seamless Loop Engine (public/music/*.mp3)', 'LIVE (awaiting owner MP3s)'],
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

  function renderTab(): void {
    for (const [id, btn] of tabBtns) btn.classList.toggle('active', id === activeTab);
    if (activeTab === 'state') content.replaceChildren(renderStateTab());
    else if (activeTab === 'tilesets') content.replaceChildren(renderTilesetsTab());
    else if (activeTab === 'hubs') content.replaceChildren(renderHubsTab());
    else if (activeTab === 'enemies') content.replaceChildren(renderEnemiesTab());
    else content.replaceChildren(renderAssetsTab());
    if (lastState) updateLiveFields(lastState);
  }

  function updateLiveFields(s: HudState): void {
    const hex = worldToHex(s.me.x, s.me.z);
    const forced = new URLSearchParams(window.location.search).get('tileset');
    setText(
      liveScene,
      `${s.scene.toUpperCase()} (${s.place || 'n/a'})${forced ? ` [tileset=${forced}]` : ''}`,
    );
    setText(livePos, `hex(${hex.col}, ${hex.row})  world(${s.me.x.toFixed(1)}, ${s.me.z.toFixed(1)})`);
    setText(
      liveStats,
      `tier:${s.settings.quality.toUpperCase()} | fps:${Math.round(s.fps)} | comp:${Math.round(s.compliance)} | fric:${Math.round(s.friction)} | kills:${s.kills}`,
    );
  }

  function setOpen(next: boolean): void {
    open = next;
    dialog.setOpen(next);
    if (next) renderTab();
  }

  // Unobtrusive top-left [DBG] trigger button (hidden in automated ?test=1 runs).
  const isTest =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('test') === '1';
  const triggerBtn = h('button', {
    type: 'button',
    class: 'dbg-trigger',
    text: 'DBG',
    title: 'Open WIP Debug & World Atlas [F9] (Esc to close)',
    'data-testid': 'debug-trigger',
  });
  if (isTest) triggerBtn.hidden = true;
  triggerBtn.addEventListener('click', () => setOpen(!open));

  return {
    dialog,
    triggerBtn,
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    update(s: HudState) {
      lastState = s;
      if (open && activeTab === 'state') updateLiveFields(s);
    },
    dispose() {
      music.dispose();
    },
  };
}
