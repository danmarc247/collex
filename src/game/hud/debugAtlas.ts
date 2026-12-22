/**
 * Tab-Toggled WIP Debug, Live Sandbox & World Atlas Console (`Tab` / `F9` / `[DBG]`, `Esc` to close).
 *
 * Clinical Swiss monochrome overlay with instantaneous Tab show/hide so you can summon any enemy,
 * swarm pack, rare elite, super-large boss, item tier (1–6), weapon class, currency, paint burst,
 * or special sequence and immediately tap Tab to inspect the live 3D result.
 *
 * SANDBOX and LIVE STATE live here; every other tab is a module under ./debug/ (one file per tab,
 * see ./debug/types.ts), loaded with a dynamic import when first opened and disposed when the tab
 * changes or the view closes, so a closed debug view does no work.
 */
import { BUILD_LABEL } from '../../build';
import { createMusicPlayer } from '../../engine/audio/musicPlayer';
import { worldToHex } from '../../sim/hex';
import type { Tier, WeaponClass } from '../../sim/items';
import {
  AUTOPLAY_STATE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayQuery,
  dispatchAutoplayToggle,
  formatAutoplayTarget,
} from './debug/autoplayBridge';
import type { DebugStoreCreator, DebugTabInstance, DebugTabMount } from './debug/types';
import { wallSwitch } from './debug/wallSwitch';
import { debugViewAvailable } from './debugAccess';
import { createDialog } from './dialog';
import { h, setText } from './dom';
import type { DebugAction, HudIntents, HudState } from './state';

export type DebugTab =
  | 'sandbox'
  | 'state'
  | 'libraries'
  | 'tilesets'
  | 'hubs'
  | 'enemies'
  | 'assets'
  | 'asset_gallery'
  | 'vfx'
  | 'item_icons'
  | 'beads'
  | 'openspec'
  | 'ink'
  | 'inspector'
  | 'autoplay';

/** Tabs that live in src/game/hud/debug/, loaded on first open (own chunks, not in the boot path). */
const MODULE_TABS: Partial<Record<DebugTab, () => Promise<DebugTabMount>>> = {
  libraries: () => import('./debug/libraryLab').then((m) => m.mountLibraryLab),
  tilesets: () => import('./debug/atlasTabs').then((m) => m.mountTilesetsTab),
  hubs: () => import('./debug/atlasTabs').then((m) => m.mountHubsTab),
  enemies: () => import('./debug/atlasTabs').then((m) => m.mountEnemiesTab),
  assets: () => import('./debug/atlasTabs').then((m) => m.mountAssetsTab),
  asset_gallery: () => import('./debug/assetGalleryTab').then((m) => m.mountAssetGalleryTab),
  vfx: () => import('./debug/vfxTab').then((m) => m.mountVfxTab),
  item_icons: () => import('./debug/itemIconsTab').then((m) => m.mountItemIconsTab),
  beads: () => import('./debug/beadsTab').then((m) => m.mountBeadsTab),
  openspec: () => import('./debug/openspecTab').then((m) => m.mountOpenSpecTab),
  ink: () => import('./debug/inkTab').then((m) => m.mountInkTab),
  inspector: () => import('./debug/inspectorTab').then((m) => m.mountInspectorTab),
  autoplay: () => import('./debug/autoplayTab').then((m) => m.mountAutoplayTab),
};

/** Focusable items for Arrow Up / Down inside the debug view. */
const NAV_ITEMS =
  'button:not([disabled]):not([hidden]), select:not([disabled]), input:not([disabled]), summary, [data-node]';

export function createDebugAtlas(intents?: HudIntents, createStore?: DebugStoreCreator) {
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
    ['autoplay', 'AUTO-PLAY'],
    ['state', 'LIVE STATE'],
    ['libraries', 'LIBRARY LAB'],
    ['beads', 'BEADS'],
    ['openspec', 'OPENSPEC'],
    ['ink', 'INK GRAPH'],
    ['inspector', 'INSPECTOR'],
    ['tilesets', '16 TILESETS'],
    ['hubs', '5 OUTPOSTS'],
    ['enemies', 'ENEMY ECOLOGY'],
    ['assets', 'TEXTURES & SHADERS'],
    ['asset_gallery', 'ASSET GALLERY'],
    ['vfx', 'VFX CATALOG'],
    ['item_icons', 'ITEM ICONS'],
  ];

  const tabBar = h('div', { class: 'dbg-tabs' });
  const tabBtns = new Map<DebugTab, HTMLButtonElement>();
  const content = h('div', { class: 'dbg-content' });
  const logBar = h('div', { class: 'dbg-log mono', text: lastLog });

  for (const [id, label] of tabs) {
    const b = h('button', { type: 'button', class: 'dbg-tab', text: label, 'data-tab': id });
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
  // Arrow Up / Down also reach disclosure rows and graph nodes (the dialog's own handler skips them).
  dialog.body.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if ((e.target as HTMLElement | null)?.tagName === 'SELECT') return;
    const items = Array.from(dialog.body.querySelectorAll<HTMLElement | SVGElement>(NAV_ITEMS)).filter(
      (n) => n.getClientRects().length > 0,
    );
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const next = items[(idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
    next?.focus();
    e.preventDefault();
    e.stopPropagation();
  });

  let instance: DebugTabInstance | null = null;
  let mountToken = 0;

  function log(msg: string): void {
    lastLog = `> ${msg}`;
    setText(logBar, lastLog);
  }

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
  const liveSlot = h('span', { class: 'mono', 'data-testid': 'live-music-slot' });
  const liveTrack = h('span', { class: 'mono', text: music.currentTrack() });
  let autoplayState: AutoplayTelemetrySnapshot = {
    enabled: false,
    mode: 'EXPLORE',
    targetLabel: 'NONE',
    targetX: null,
    targetZ: null,
    kills: 0,
    pickups: 0,
    stallTicks: 0,
  };
  let sandboxAutoplayBtn: HTMLButtonElement | null = null;
  let sandboxAutoplayReadout: HTMLElement | null = null;

  function syncSandboxAutoplayUi(): void {
    if (sandboxAutoplayBtn) {
      setText(sandboxAutoplayBtn, autoplayState.enabled ? 'AUTO-PLAY: ON' : 'AUTO-PLAY: OFF');
      sandboxAutoplayBtn.className = `dbg-btn ${autoplayState.enabled ? 'danger' : 'accent'}`;
      sandboxAutoplayBtn.setAttribute('aria-pressed', String(autoplayState.enabled));
    }
    if (sandboxAutoplayReadout) {
      setText(
        sandboxAutoplayReadout,
        autoplayState.enabled
          ? `BOT ${autoplayState.mode} -> ${formatAutoplayTarget(autoplayState)} | kills:${autoplayState.kills} pickups:${autoplayState.pickups}`
          : 'AUTO-PLAY: OFF (manual control)',
      );
    }
  }

  const onAutoplayState = (ev: Event): void => {
    const detail = (ev as CustomEvent<AutoplayTelemetrySnapshot>).detail;
    if (!detail) return;
    autoplayState = detail;
    syncSandboxAutoplayUi();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(AUTOPLAY_STATE_EVENT, onAutoplayState);
  }

  function renderSandboxTab(): HTMLElement {
    const wrap = h('div', { class: 'dbg-section' });

    // 1. Enemies & Swarms
    wrap.append(h('h4', { class: 'dbg-group-title', text: 'SUMMON ENEMIES, SWARMS, ELITES & BOSSES' }));
    const enemyGrid = h(
      'div',
      { class: 'dbg-grid' },
      actionBtn('+1 PROXY FRAME', { type: 'spawn_enemy', kind: 'standin', count: 1 }),
      actionBtn('+1 RUNNER', { type: 'spawn_enemy', kind: 'runner', count: 1 }),
      actionBtn('+1 ENFORCER', { type: 'spawn_enemy', kind: 'enforcer', count: 1 }),
      actionBtn('+1 SIGNAL DEFECTOR', { type: 'spawn_enemy', kind: 'heretic', count: 1 }),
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
    const autoplayBtn = h('button', {
      type: 'button',
      class: `dbg-btn ${autoplayState.enabled ? 'danger' : 'accent'}`,
      text: autoplayState.enabled ? 'AUTO-PLAY: ON' : 'AUTO-PLAY: OFF',
      'data-testid': 'sandbox-autoplay-toggle',
    });
    autoplayBtn.setAttribute('aria-pressed', String(autoplayState.enabled));
    autoplayBtn.addEventListener('click', () => {
      const next = !autoplayState.enabled;
      dispatchAutoplayToggle(next);
      log(`AUTO-PLAY ${next ? 'ENABLED' : 'DISABLED'}`);
      intents?.uiSound('click');
    });
    vitalGrid.append(autoplayBtn, wallSwitch(log));
    sandboxAutoplayBtn = autoplayBtn;
    const autoplayReadout = h('div', {
      class: 'mono small muted',
      'data-testid': 'sandbox-autoplay-readout',
      text: 'AUTO-PLAY: OFF (manual control)',
    });
    sandboxAutoplayReadout = autoplayReadout;
    syncSandboxAutoplayUi();
    dispatchAutoplayQuery();
    wrap.append(vitalGrid, autoplayReadout);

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
      h('div', { text: 'MUSIC SLOT' }),
      liveSlot,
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
        text: 'MP3 LOOP AUDITION (one file per slot, names in public/music/README.md):',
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
        text: '[DONE] 16 Regional Hex Tilesets + 5 Sector Hubs + 5-Level Detail Options (Minimal -> Ultra High)',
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

  function unmount(): void {
    mountToken++;
    instance?.dispose?.();
    instance = null;
  }

  function renderTab(): void {
    unmount();
    for (const [id, btn] of tabBtns) {
      btn.classList.toggle('active', id === activeTab);
      btn.setAttribute('aria-pressed', String(id === activeTab));
    }
    const loader = MODULE_TABS[activeTab];
    if (!loader) {
      content.replaceChildren(activeTab === 'sandbox' ? renderSandboxTab() : renderStateTab());
      if (lastState) updateLiveFields(lastState);
      return;
    }
    const token = mountToken;
    content.replaceChildren(h('div', { class: 'muted small mono', role: 'status', text: 'LOADING TAB...' }));
    void loader()
      .then((mount) => {
        if (token !== mountToken || !open) return;
        instance = mount({ intents, log, createStore });
        content.replaceChildren(instance.el);
        if (lastState) instance.update?.(lastState);
      })
      .catch((err: unknown) => {
        if (token !== mountToken) return;
        content.replaceChildren(h('div', { class: 'mono', text: `Tab failed to load: ${String(err)}` }));
      });
  }

  function updateLiveFields(s: HudState): void {
    setText(liveSlot, intents?.musicStatus?.() ?? 'silent');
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
    else {
      unmount();
      content.replaceChildren();
    }
  }

  // Unobtrusive top-left [DBG] trigger button, for development only.
  const triggerBtn = h('button', {
    type: 'button',
    class: 'dbg-trigger',
    text: 'DBG [TAB]',
    title: 'Toggle Debug Sandbox & World Atlas [Tab] (Esc to close)',
    'data-testid': 'debug-trigger',
  });
  if (!debugViewAvailable()) triggerBtn.hidden = true;
  triggerBtn.addEventListener('click', () => setOpen(!open));

  return {
    dialog,
    triggerBtn,
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    update(s: HudState) {
      lastState = s;
      if (!open) return;
      if (activeTab === 'state') updateLiveFields(s);
      else instance?.update?.(s);
    },
    /** Opens the view on one tab (debug shortcuts and tests). */
    openTab(tab: DebugTab) {
      activeTab = tab;
      if (open) renderTab();
      else setOpen(true);
    },
    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener(AUTOPLAY_STATE_EVENT, onAutoplayState);
      }
      unmount();
      music.dispose();
    },
  };
}
