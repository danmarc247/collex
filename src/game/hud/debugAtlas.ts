/**
 * Tab-Toggled WIP Debug, Live Sandbox & World Atlas Console (`Tab` / `F9` / `[DBG]`, `Esc` to close).
 *
 * Clinical Swiss monochrome overlay with instantaneous Tab show/hide so you can summon any enemy,
 * swarm pack, rare elite, super-large boss, item tier (1–6), weapon class, currency, paint burst,
 * or special sequence and immediately tap Tab to inspect the live 3D result.
 */
import { BUILD_LABEL } from '../../build';
import { SURFACES } from '../../engine/assets/manifest';
import { createMusicPlayer } from '../../engine/audio/musicPlayer';
import { type LibraryLayer, LOADED_LIBRARIES } from '../../engine/libraryRegistry';
import { TILESET_ECOLOGIES } from '../../sim/enemies/ecology';
import { worldToHex } from '../../sim/hex';
import type { Tier, WeaponClass } from '../../sim/items/types';
import { INSTALLMENTS, TILESETS, type TilesetId, type TilesetSpec } from '../view/level/tilesets';
import { createDialog } from './dialog';
import { h, setText } from './dom';
import type { DebugAction, HudIntents, HudState } from './state';

type DebugTab = 'sandbox' | 'state' | 'libraries' | 'tilesets' | 'hubs' | 'enemies' | 'assets';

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

export function createDebugAtlas(intents?: HudIntents) {
  const dialog = createDialog({
    title: `COLLEX // DEBUG SANDBOX & ATLAS (${BUILD_LABEL})`,
    testid: 'debug-atlas',
    cls: 'dlg-debug',
    labelId: 'dlg-debug-title',
  });

  const music = createMusicPlayer();
  let activeTab: DebugTab = 'sandbox';
  let open = false;
  let lastState: HudState | null = null;
  let lastLog = 'READY — PRESS [TAB] ANYTIME TO SHOW / HIDE INSTANTLY';

  const tabs: readonly [DebugTab, string][] = [
    ['sandbox', 'SANDBOX / SUMMON'],
    ['state', 'LIVE STATE'],
    ['libraries', 'LIBRARIES & GRAPH'],
    ['tilesets', '16 TILESETS'],
    ['hubs', '5 OUTPOSTS'],
    ['enemies', 'ENEMY ECOLOGY'],
    ['assets', 'TEXTURES & SHADERS'],
  ];

  const tabBar = h('div', { class: 'dbg-tabs' });
  const tabBtns = new Map<DebugTab, HTMLButtonElement>();
  const content = h('div', { class: 'dbg-content' });
  const logBar = h('div', { class: 'dbg-log mono', text: lastLog });

  for (const [id, label] of tabs) {
    const b = h('button', { type: 'button', class: 'dbg-tab', text: label });
    b.addEventListener('click', () => {
      activeTab = id;
      renderTab();
    });
    tabBtns.set(id, b);
    tabBar.append(b);
  }

  const closeBtn = h('button', { type: 'button', class: 'btn', text: 'HIDE [TAB / ESC]' });
  closeBtn.addEventListener('click', () => setOpen(false));
  dialog.header.append(closeBtn);
  dialog.body.append(tabBar, content, logBar);
  dialog.setOpen(false);

  function fire(action: DebugAction): void {
    const msg = intents?.debugAction?.(action) ?? 'No live game binding';
    lastLog = `> ${msg}  —  [PRESS TAB TO SEE LIVE]`;
    setText(logBar, lastLog);
    intents?.uiSound('click');
  }

  function actionBtn(label: string, action: DebugAction, cls = ''): HTMLButtonElement {
    const b = h('button', { type: 'button', class: `dbg-btn ${cls}`.trim(), text: label });
    b.addEventListener('click', () => fire(action));
    return b;
  }

  // Live fields updated without rebuilding DOM on the Live State tab.
  const livePos = h('span', { class: 'mono' });
  const liveScene = h('span', { class: 'mono' });
  const liveStats = h('span', { class: 'mono' });
  const liveTrack = h('span', { class: 'mono', text: music.currentTrack() });

  function renderSandboxTab(): HTMLElement {
    const wrap = h('div', { class: 'dbg-section' });

    // 1. Enemies & Swarms
    wrap.append(h('h4', { class: 'dbg-group-title', text: 'SUMMON ENEMIES, SWARMS, ELITES & BOSSES' }));
    const enemyGrid = h(
      'div',
      { class: 'dbg-grid' },
      actionBtn('+1 STAND-IN', { type: 'spawn_enemy', kind: 'standin', count: 1 }),
      actionBtn('+1 RUNNER', { type: 'spawn_enemy', kind: 'runner', count: 1 }),
      actionBtn('+1 ENFORCER', { type: 'spawn_enemy', kind: 'enforcer', count: 1 }),
      actionBtn('+1 HERETIC', { type: 'spawn_enemy', kind: 'heretic', count: 1 }),
      actionBtn('+1 MEDUSA DRONE', { type: 'spawn_enemy', kind: 'drone', count: 1 }),
      actionBtn(
        '+1 RARE FILIGREE ELITE',
        { type: 'spawn_enemy', kind: 'enforcer', elite: true, count: 1 },
        'accent',
      ),
      actionBtn(
        '+1 SUPER-LARGE BOSS',
        { type: 'spawn_enemy', kind: 'understudy', elite: false, count: 1 },
        'danger',
      ),
      actionBtn('SQUAD x5 (CORE PACK)', { type: 'spawn_enemy', kind: 'standin', count: 5 }),
      actionBtn('SWARM x15 (RUNNERS)', { type: 'spawn_enemy', kind: 'runner', count: 15 }, 'accent'),
      actionBtn('DRONE SWARM x10', { type: 'spawn_enemy', kind: 'drone', count: 10 }),
      actionBtn(
        'ELITE HIT SQUAD x3',
        { type: 'spawn_enemy', kind: 'heretic', elite: true, count: 3 },
        'danger',
      ),
      actionBtn('CLEAR ALL ENEMIES', { type: 'clear_enemies' }, 'danger'),
    );
    wrap.append(enemyGrid);

    // 2. Items & Weapon Classes
    wrap.append(
      h('h4', { class: 'dbg-group-title', text: 'SUMMON ITEMS (TIERS 1–6) & EQUIP WEAPON CLASSES' }),
    );
    const tiers: readonly [Tier, string, string][] = [
      [1, 'DROP T1 COMMON (WHITE)', ''],
      [2, 'DROP T2 UNCOMMON (GREEN)', ''],
      [3, 'DROP T3 RARE (BLUE)', ''],
      [4, 'DROP T4 EPIC (PURPLE)', 'accent'],
      [5, 'DROP T5 LEGENDARY (ORANGE)', 'accent'],
      [6, 'DROP T6 ARTIFACT (RED)', 'danger'],
    ];
    const weapons: readonly [WeaponClass, string][] = [
      ['halberd', 'EQUIP SONIC POLE-CANNON'],
      ['baton', 'EQUIP ARC BATON'],
      ['shotgun', 'EQUIP PNEUMATIC SHOTGUN'],
      ['rifle', 'EQUIP RAIL RIFLE'],
      ['proptool', 'EQUIP PROP-TOOL'],
    ];
    const itemGrid = h(
      'div',
      { class: 'dbg-grid' },
      ...tiers.map(([tier, label, cls]) => actionBtn(label, { type: 'spawn_item', tier }, cls)),
      ...weapons.map(([weaponClass, label]) =>
        actionBtn(label, { type: 'spawn_item', tier: 4, weaponClass, equip: true }, 'accent'),
      ),
    );
    wrap.append(itemGrid);

    // 3. Currencies, Vitals & Player Modifiers
    wrap.append(h('h4', { class: 'dbg-group-title', text: 'CURRENCIES, VITALS & CHEATS' }));
    const vitalGrid = h(
      'div',
      { class: 'dbg-grid' },
      actionBtn('+500 SCRIP', { type: 'grant_currencies', scrip: 500 }),
      actionBtn('+50 TAPE', { type: 'grant_currencies', tape: 50 }),
      actionBtn('+20 CIPHER KEYS', { type: 'grant_currencies', redactions: 20 }),
      actionBtn('+1 CHARACTER LEVEL', { type: 'level_up', levels: 1 }, 'accent'),
      actionBtn('FULL HEAL + MAX STIMS', { type: 'full_heal' }, 'accent'),
      actionBtn('TOGGLE GOD MODE', { type: 'toggle_god' }, 'danger'),
      actionBtn('TOGGLE STATS-GL', { type: 'toggle_stats' }, 'accent'),
    );
    wrap.append(vitalGrid);

    // 4. Special Events, Sequences & Live Zone Deploy
    wrap.append(h('h4', { class: 'dbg-group-title', text: 'SPECIAL EVENTS, METERS & ZONE TRANSITIONS' }));
    const eventGrid = h(
      'div',
      { class: 'dbg-grid' },
      actionBtn('PAINT SPLAT BURST x16', { type: 'paint_burst', count: 16 }, 'accent'),
      actionBtn('COMPLIANCE +35', { type: 'meters', complianceDelta: 35 }),
      actionBtn('FRICTION +35', { type: 'meters', frictionDelta: 35 }),
      actionBtn('RESET METERS', { type: 'meters', reset: true }),
      actionBtn('FORCE MAX UI DECAY', { type: 'set_decay', value: 1 }, 'danger'),
      actionBtn('AUTO UI DECAY', { type: 'set_decay', value: null }),
      actionBtn('OPEN EXIT PORTAL', { type: 'open_exit' }, 'accent'),
      actionBtn('ZONE ENTRY FLY-BY', { type: 'trigger_flyby' }),
      actionBtn('TRIGGER COLLAPSE SEQ', { type: 'trigger_collapse' }, 'danger'),
      actionBtn('DEPLOY: TENEMENT', { type: 'deploy_scene', scene: 'tenement' }),
      actionBtn('DEPLOY: FOUNDRY', { type: 'deploy_scene', scene: 'foundry' }),
      actionBtn('DEPLOY: STACKS', { type: 'deploy_scene', scene: 'stacks' }),
    );
    wrap.append(eventGrid);

    return wrap;
  }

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
        text: '[DONE] Swiss Monochrome Design System (Cormorant Garamond, Inter, IBM Plex Mono, Newsreader, redaction pills)',
      }),
      h('li', {
        text: '[DONE] Moire Ribbon Intro Loader + Live 3D Splintered-Web Title Sculpture + Zone Fly-By',
      }),
      h('li', {
        text: '[DONE] 16 Regional Hex Tilesets + 5 Installment Hubs + 5-Level Detail Options (Minimal -> Ultra High)',
      }),
      h('li', {
        text: '[DONE] Couture-Sci-Fi Unit K-04 Rig + Acoustic Sonic Pole-Cannon + Tab Live Sandbox Console',
      }),
      h('li', {
        text: '[NEXT] Solid Opaque Ground (Remove Undercity) + 6-12x Macro Hex Maps + 6 Layout Archetypes (Maze/Prairie/Cave)',
      }),
      h('li', {
        text: '[COMING SOON] Bespoke per-tileset furniture, 10-30 instanced swarm creatures, 6 Boss rigs & Finale scene',
      }),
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
    wrap.append(h('h4', { class: 'dbg-group-title', text: '5 INSTALLMENT OUTPOST VARIANTS (OUTPOST-04)' }));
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
      ['Portal Concentric Grainy Vortex Shader', 'LIVE'],
      ['Enemy Horizontal Scan-Band Shear + Filigree + Medusa Drones', 'LIVE'],
      ['Couture-Sci-Fi Unit K-04 + Acoustic Sonic Pole-Cannon', 'LIVE'],
      ['Rapier 3D WASM Physics (@dimforge/rapier3d-compat)', 'LIVE'],
      ['BVH Accelerated Mesh Collisions (three-mesh-bvh)', 'LIVE'],
      ['NavMesh Pathfinding (three-pathfinding)', 'LIVE'],
      ['WebGPU Batched Particles (three.quarks/webgpu)', 'LIVE'],
      ['Physical WebGPU Daylight Atmosphere (native r187)', 'LIVE'],
      ['VRM 1.0 Avatar Loader (@pixiv/three-vrm)', 'LIVE'],
      ['GPU/CPU Telemetry Overlay (stats-gl) & Event Bus (nanoevents)', 'LIVE'],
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

  function renderLibrariesTab(): HTMLElement {
    const wrap = h('div', { class: 'dbg-section' });
    wrap.append(
      h('p', {
        class: 'muted small mono',
        text: `LOADED RUNTIME STACK (${LOADED_LIBRARIES.length} PINNED LIBRARIES) — UNIDIRECTIONAL DATA FLOW: PURE SIM/AI -> ECS (KOOTA) -> BUS/STORE -> WEBGPU RENDERER & HUD`,
      }),
    );
    const byLayer = new Map<LibraryLayer, (typeof LOADED_LIBRARIES)[number][]>();
    for (const lib of LOADED_LIBRARIES) {
      const list = byLayer.get(lib.layer) ?? [];
      list.push(lib);
      byLayer.set(lib.layer, list);
    }
    for (const [layer, libs] of byLayer) {
      wrap.append(h('h4', { class: 'dbg-group-title', text: `${layer.toUpperCase()} (${libs.length})` }));
      for (const lib of libs) {
        const rel = [
          lib.readsFrom.length ? `IN ← ${lib.readsFrom.join(', ')}` : 'IN ← (root)',
          lib.feedsInto.length ? `OUT → ${lib.feedsInto.join(', ')}` : 'OUT → (terminal)',
        ].join('   |   ');
        wrap.append(
          h(
            'div',
            { class: 'dbg-card' },
            h(
              'div',
              { class: 'dbg-card-head' },
              h('strong', { class: 'mono', text: `${lib.pkg}@${lib.version}` }),
              h('span', { class: 'dbg-badge live', text: 'LOADED' }),
              h('span', { class: 'muted small mono', text: lib.module }),
            ),
            h('div', { class: 'small', text: lib.role }),
            h('div', { class: 'muted small mono', text: rel }),
          ),
        );
      }
    }
    return wrap;
  }

  function renderTab(): void {
    for (const [id, btn] of tabBtns) btn.classList.toggle('active', id === activeTab);
    if (activeTab === 'sandbox') content.replaceChildren(renderSandboxTab());
    else if (activeTab === 'state') content.replaceChildren(renderStateTab());
    else if (activeTab === 'libraries') content.replaceChildren(renderLibrariesTab());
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
    text: 'DBG [TAB]',
    title: 'Toggle Debug Sandbox & World Atlas [Tab] (Esc to close)',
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
