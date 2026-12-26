/**
 * Tab-Toggled WIP Debug, Live Sandbox & World Atlas Console (`Tab` / `F9` / `[DBG]`, `Esc` to close).
 *
 * Clinical Swiss monochrome overlay with instantaneous Tab show/hide so you can summon any enemy,
 * swarm pack, rare elite, super-large boss, item tier (1–6), weapon class, currency, paint burst,
 * or special sequence and immediately tap Tab to inspect the live 3D result.
 *
 * Loaded by ../debugAtlas.ts when the view is first opened, so players do not download it.
 * SANDBOX and LIVE STATE live here; every other tab is a module next to this file (one file per tab,
 * see ./types.ts), loaded with a dynamic import when first opened and disposed when the tab
 * changes or the view closes, so a closed debug view does no work.
 */

import '../styles/inspector.css';
import { BUILD_LABEL } from '../../../build';
import { worldToHex } from '../../../sim/core';
import type { Tier, WeaponClass } from '../../../sim/items';
import type { createDialog } from '../dialog';
import { h, setText } from '../dom';
import type { DebugAction, HudIntents, HudState } from '../state';
import {
  AUTOPLAY_STATE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayQuery,
  dispatchAutoplayToggle,
  formatAutoplayTarget,
} from './autoplayBridge';
import { mountGlyphsTab } from './glyphsTab';
import { landmarkList } from './landmarkList';
import { createMusicControls } from './musicControls';
import { quickStart } from './quickStart';
import type { DebugStoreCreator, DebugTabInstance, DebugTabMount } from './types';

export type DebugTab =
  | 'sandbox'
  | 'review'
  | 'state'
  | 'libraries'
  | 'tilesets'
  | 'hubs'
  | 'enemies'
  | 'assets'
  | 'asset_gallery'
  | 'models'
  | 'vfx'
  | 'item_icons'
  | 'glyphs'
  | 'beads'
  | 'openspec'
  | 'ink'
  | 'inspector'
  | 'autoplay'
  | 'stress';

/** Tabs with a module of their own, loaded on first open. */
const MODULE_TABS: Partial<Record<DebugTab, () => Promise<DebugTabMount>>> = {
  review: () => import('./reviewTab').then((m) => m.mountReviewTab),
  libraries: () => import('./libraryLab').then((m) => m.mountLibraryLab),
  tilesets: () => import('./atlasTabs').then((m) => m.mountTilesetsTab),
  hubs: () => import('./atlasTabs').then((m) => m.mountHubsTab),
  enemies: () => import('./atlasTabs').then((m) => m.mountEnemiesTab),
  assets: () => import('./atlasTabs').then((m) => m.mountAssetsTab),
  asset_gallery: () => import('./assetGalleryTab').then((m) => m.mountAssetGalleryTab),
  models: () => import('./actorReviewTab').then((m) => m.mountActorReviewTab),
  vfx: () => import('./vfxTab').then((m) => m.mountVfxTab),
  glyphs: async () => mountGlyphsTab,
  item_icons: () => import('./itemIconsTab').then((m) => m.mountItemIconsTab),
  beads: () => import('./beadsTab').then((m) => m.mountBeadsTab),
  openspec: () => import('./openspecTab').then((m) => m.mountOpenSpecTab),
  ink: () => import('./inkTab').then((m) => m.mountInkTab),
  inspector: () => import('./inspectorTab').then((m) => m.mountInspectorTab),
  autoplay: () => import('./autoplayTab').then((m) => m.mountAutoplayTab),
  stress: () => import('./stressBenchTab').then((m) => m.mountStressBenchTab),
};

/** Focusable items for Arrow Up / Down inside the debug view. */
const NAV_ITEMS =
  'a[href], button:not([disabled]):not([hidden]), select:not([disabled]), input:not([disabled]), summary, [data-node]';

export interface DebugConsoleOptions {
  readonly dialog: ReturnType<typeof createDialog>;
  readonly intents?: HudIntents;
  readonly createStore?: DebugStoreCreator;
  /** Closes the whole view. */
  readonly close: () => void;
}

export function createDebugConsole({ dialog, intents, createStore, close }: DebugConsoleOptions) {
  let activeTab: DebugTab =
    typeof window !== 'undefined' && /(?:\?|&)stressBench=1(?:&|$)/.test(window.location.search)
      ? 'stress'
      : 'sandbox';
  let open = false;
  let lastState: HudState | null = null;
  let lastLog = 'READY — PRESS [TAB] ANYTIME TO SHOW / HIDE INSTANTLY';

  const tabs: readonly [DebugTab, string][] = [
    ['sandbox', 'SANDBOX / SUMMON'],
    ['review', 'REVIEW'],
    ['autoplay', 'AUTO-PLAY'],
    ['stress', 'STRESS BENCH'],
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
    ['models', 'MODELS'],
    ['vfx', 'VFX CATALOG'],
    ['item_icons', 'ITEM ICONS'],
    ['glyphs', 'GLYPHS'],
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
  closeBtn.addEventListener('click', close);
  dialog.header.append(closeBtn);
  dialog.body.append(tabBar, content, logBar);
  dialog.body.addEventListener('collex:debug-close', close);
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
  const liveTrack = h('span', { class: 'mono', text: 'none (drop .mp3 into public/music/)' });
  const musicControls = createMusicControls(liveTrack);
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
  const listeners = new AbortController();
  if (typeof window !== 'undefined') {
    window.addEventListener(AUTOPLAY_STATE_EVENT, onAutoplayState, { signal: listeners.signal });
  }

  const quick = quickStart(fire, close);
  function renderSandboxTab(): HTMLElement {
    const wrap = h('div', { class: 'dbg-section' });

    wrap.append(quick.el);
    if (lastState) quick.update(lastState);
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
      actionBtn(
        'SUMMON: VOLATILE ELITE',
        { type: 'spawn_enemy', kind: 'enforcer', elite: true, count: 1, radius: 2, trait: 'volatile' },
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
    vitalGrid.append(autoplayBtn);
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
        text: '[DONE] Solid Opaque Ground, Pure Black Outside + 6-12x Macro Hex Maps + 6 Layout Archetypes (Maze/Prairie/Cave)',
      }),
      h('li', {
        text: '[COMING SOON] Bespoke per-tileset furniture, 10-30 instanced swarm creatures, 6 Boss rigs & Finale scene',
      }),
    );
    box.append(
      grid,
      landmarkList(),
      musicControls.musicRow,
      h('h4', { text: 'PROJECT PROGRESS' }),
      statusList,
    );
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
    if (next) {
      if (activeTab === 'stress' && instance) {
        if (lastState) instance.update?.(lastState);
      } else renderTab();
    } else if (!(activeTab === 'stress' && instance?.el.getAttribute('data-bench-running') === 'true')) {
      unmount();
      content.replaceChildren();
    }
  }

  return {
    setOpen,
    update(s: HudState) {
      lastState = s;
      if (!open) return;
      if (activeTab === 'sandbox') quick.update(s);
      if (activeTab === 'state') updateLiveFields(s);
      else instance?.update?.(s);
    },
    dispose() {
      listeners.abort();
      unmount();
      musicControls.dispose();
    },
  };
}
