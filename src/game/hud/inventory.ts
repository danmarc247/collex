/**
 * Unified 3-column Character, Gear, Augmentations & Inventory sheet:
 * - Left column: K-04 live rig preview (WebGPU/WebGL 2 with 2D SVG fallback), Unit Level & XP bar,
 *   Chassis Profile badge (never "class"), core stats, and collapsible Detailed Stats Drawer.
 * - Center column: 6 Paperdoll equipment slots with --ui-rarity-* borders, item level, socket pips,
 *   and inline Augmentation Socket Drawer for one-click socket/unsocket.
 * - Right column: Grid/List 40-cell bag with ALL/GEAR/AUGMENTATIONS/JUNK filters, deterministic
 *   RARITY/POWER/SLOT sorting, Side-by-Side Comparison Tooltip with green/red deltas, mark-as-junk &
 *   Quick Salvage Junk, and persistent Scrip/Tape/Redactions currency footer.
 * - Pluggable tabs and side drawers via `sheetRegistry.ts`.
 */
import './character/character.css';
import './character/characterScreen.css';
import type { Item, ItemSlot, Tier } from '../../sim/items';
import { INVENTORY_CAPACITY, ITEM_SLOTS, WEAPON_CLASS_NAMES } from '../../sim/items';
import { describeItem } from '../../sim/items/index';
import { WEAPONS } from '../../sim/tuning';
import {
  BAG_FILTERS,
  type BagFilter,
  type BagSort,
  buildBagGridCells,
  cycleBagSort,
} from './character/bagLogic';
import { fmt1, formatChassisProfileLabel } from './character/characterMath';
import { deriveModel } from './character/model';
import { createRigViewport, type RigViewport } from './character/rigViewport';
import {
  listSheetDrawers,
  listSheetTabs,
  onSheetRegistryChange,
  type SheetExtensionDescriptor,
  type SheetExtensionHandle,
} from './character/sheetRegistry';
import { createTicker } from './character/ticker';
import { createDialog, type Dialog, keepFocus } from './dialog';
import { clear, h, setAttr, setHidden, setText, svg, toggleClass } from './dom';
import { tierPips } from './icons';
import { createInventoryViz } from './inventoryViz';
import { actionBar, isGem, itemActionButtons, ownedFrames } from './itemActions';
import { itemIcon, slotIcon } from './itemIcons';
import { compareStats, itemSig, tierBadge, tierCss } from './itemview';
import type { HudIntents, HudState } from './state';
import { fmtDelta, STAT_LABELS, STR } from './strings';
import type { Ui } from './ui';

const PRIMARY_TAB_ID = 'character-gear';

const BAG_FILTER_LABELS: Record<BagFilter, string> = {
  ALL: 'ALL',
  GEAR: 'GEAR',
  AUGMENTATIONS: 'AUGMENTATIONS',
  JUNK: 'JUNK',
};

const RARITY_TOKEN_BY_TIER: Record<Tier, string> = {
  1: 'var(--ui-rarity-common, #d4d7de)',
  2: 'var(--ui-rarity-uncommon, #4ade80)',
  3: 'var(--ui-rarity-rare, #38bdf8)',
  4: 'var(--ui-rarity-epic, #c084fc)',
  5: 'var(--ui-rarity-legendary, #ffb347)',
  6: 'var(--ui-rarity-paradox, #ff2442)',
};

function rarityVar(tier: Tier): string {
  return RARITY_TOKEN_BY_TIER[tier] ?? RARITY_TOKEN_BY_TIER[1];
}

function socketPipsText(item: Item): string {
  if (!item.sockets) return '';
  const lensPip = item.sockets.lens ? '●' : '○';
  const cuePip = item.sockets.cue ? '●' : '○';
  return `${lensPip}${cuePip}`;
}

function canMountRigCanvas(): boolean {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return false;
  }
  const probe = document.createElement('canvas') as Partial<HTMLCanvasElement>;
  if (typeof probe.getContext !== 'function') return false;
  try {
    const gl = (probe.getContext('webgl2') ?? probe.getContext('webgl')) as {
      getExtension?: (name: string) => { loseContext?: () => void } | null;
    } | null;
    if (gl) {
      gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
      return true;
    }
  } catch {
    // Ignore probe context failure and fall back to WebGPU / 2D check.
  }
  return (
    typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean((navigator as { gpu?: unknown }).gpu)
  );
}

function createRigFallbackSilhouette(): SVGElement {
  return svg(
    'svg',
    {
      class: 'inv-rig-fallback-svg',
      viewBox: '0 0 120 84',
      'aria-hidden': 'true',
    },
    svg('line', { x1: 60, y1: 6, x2: 60, y2: 78, class: 'inv-rig-axis' }),
    svg('ellipse', { cx: 60, cy: 74, rx: 28, ry: 4, class: 'inv-rig-turntable' }),
    svg('circle', { cx: 60, cy: 20, r: 7, class: 'inv-rig-head' }),
    svg('path', { d: 'M44 31 L76 31 L70 50 L50 50 Z', class: 'inv-rig-torso' }),
    svg('path', { d: 'M44 33 L34 48 M76 33 L88 45', class: 'inv-rig-limb' }),
    svg('path', { d: 'M53 50 L49 72 M67 50 L71 72', class: 'inv-rig-limb' }),
  );
}

function shortName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 1) return name.slice(0, 7);
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function createStatTile(label: string, testid: string): { el: HTMLElement; val: HTMLElement } {
  const val = h('span', { class: 'ucs-stat-value', 'data-testid': testid, text: '0' });
  const el = h('div', { class: 'ucs-stat-tile' }, h('span', { class: 'ucs-stat-label', text: label }), val);
  return { el, val };
}

function createDetailRow(label: string, testid: string): { el: HTMLElement; val: HTMLElement } {
  const val = h('span', { class: 'ucs-detail-val', 'data-testid': testid, text: '—' });
  const el = h('div', { class: 'ucs-detail-row' }, h('span', { class: 'ucs-detail-key', text: label }), val);
  return { el, val };
}

function renderItemPane(tag: string, item: Item): HTMLElement {
  const d = describeItem(item);
  const pane = h(
    'div',
    { class: 'ucs-compare-pane', 'data-item-id': item.id },
    h('span', { class: 'ucs-compare-pane-tag', text: tag }),
    h(
      'div',
      { class: 'tt-head' },
      itemIcon(item, 32),
      h('div', { class: 'tt-title', text: `${d.title} · ILV ${item.level}` }),
    ),
    tierBadge(item),
  );
  const ul = h('ul', { class: 'tt-lines' });
  for (const line of d.lines) ul.append(h('li', { text: line }));
  pane.append(ul);
  return pane;
}

interface MountedExtension {
  readonly descriptor: SheetExtensionDescriptor;
  readonly button?: HTMLButtonElement;
  readonly panel: HTMLElement;
  readonly handle: SheetExtensionHandle | null;
}

export interface InventoryPanel {
  dialog: Dialog;
  update(s: HudState): void;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  dispose(): void;
}

export function createInventory(ui: Ui, intents: HudIntents, onClose: () => void): InventoryPanel {
  const dialog = createDialog({
    title: STR.inventory.heading,
    testid: 'inventory-panel',
    cls: 'dlg-inventory',
    labelId: 'dlg-inv',
  });
  const closeBtn = ui.button(STR.inventory.close, onClose, {
    key: 'inv:close',
    cls: 'btn-small',
    sound: 'close',
  });
  dialog.header.append(closeBtn);

  const ticker = createTicker(dialog.el);
  const viz = createInventoryViz(ticker);

  // ---------- Left Column: K-04 Rig, Level/XP, Chassis Profile, Core Stats & Detailed Stats Drawer ----------
  const rigMetaEl = h('span', {
    class: 'cs-code inv-rig-meta',
    'data-testid': 'inv-rig-meta',
    text: 'UNARMED · 0/6',
  });
  const rigFallbackStatus = h('span', {
    class: 'inv-rig-fallback-status',
    text: '2D SILHOUETTE · READY',
  });
  const rigFallback = h(
    'div',
    { class: 'inv-rig-fallback', 'data-testid': 'rig-viewport-fallback' },
    createRigFallbackSilhouette(),
    h(
      'div',
      { class: 'inv-rig-fallback-badge' },
      h('span', { class: 'inv-rig-fallback-title', text: 'K-04 CHASSIS' }),
      rigFallbackStatus,
    ),
  );
  const rigBox = h(
    'div',
    { class: 'inv-rig-preview', 'data-testid': 'inv-rig-preview' },
    h('div', { class: 'inv-rig-head' }, h('span', { class: 'cs-h', text: 'UNIT K-04' }), rigMetaEl),
    rigFallback,
  );

  const levelEl = h('span', { class: 'ucs-level', 'data-testid': 'ucs-level', text: 'UNIT LV 1' });
  const xpTextEl = h('span', { class: 'ucs-xp-text', 'data-testid': 'ucs-xp-text', text: '0 / 100 XP' });
  const xpFillEl = h('div', { class: 'ucs-xp-fill' });
  const xpBarEl = h(
    'div',
    {
      class: 'ucs-xp-track',
      'data-testid': 'ucs-xp-bar',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    },
    xpFillEl,
  );
  const chassisBadgeEl = h('p', {
    class: 'ucs-chassis-badge',
    'data-testid': 'ucs-chassis-profile',
    text: `CHASSIS PROFILE: ${formatChassisProfileLabel()}`,
  });
  const progressionBox = h(
    'div',
    { class: 'ucs-progression' },
    h('div', { class: 'ucs-level-row' }, levelEl, xpTextEl),
    xpBarEl,
    chassisBadgeEl,
  );

  const coreIntegrity = createStatTile('INTEGRITY', 'ucs-stat-integrity');
  const coreStamina = createStatTile('STAMINA', 'ucs-stat-stamina');
  const coreExpectedHit = createStatTile('EXPECTED HIT', 'ucs-stat-hit');
  const coreArmor = createStatTile('ARMOR', 'ucs-stat-armor');
  const coreStatsGrid = h(
    'div',
    { class: 'ucs-core-stats' },
    coreIntegrity.el,
    coreStamina.el,
    coreExpectedHit.el,
    coreArmor.el,
  );

  let detailedOpen = false;
  const detailedDps = createDetailRow('DPS', 'ucs-detail-dps');
  const detailedCrit = createDetailRow('CRIT', 'ucs-detail-crit');
  const detailedArmor = createDetailRow('ARMOR / MIT', 'ucs-detail-armor');
  const detailedResist = createDetailRow('RESISTANCES', 'ucs-detail-resist');
  const detailedMove = createDetailRow('MOVE SPEED', 'ucs-detail-move');
  const detailedEntropy = createDetailRow('ENTROPY', 'ucs-detail-entropy');
  const detailedDrawer = h(
    'div',
    {
      id: 'ucs-detailed-stats',
      class: 'ucs-detailed-drawer',
      'data-testid': 'detailed-stats-drawer',
      role: 'region',
      'aria-label': 'Detailed combat telemetry',
      hidden: true,
    },
    detailedDps.el,
    detailedCrit.el,
    detailedArmor.el,
    detailedResist.el,
    detailedMove.el,
    detailedEntropy.el,
  );
  const detailedToggleBtn = ui.button(
    'DETAILED STATS ▸',
    () => {
      detailedOpen = !detailedOpen;
      setAttr(detailedToggleBtn, 'aria-expanded', String(detailedOpen));
      setText(detailedToggleBtn, detailedOpen ? 'DETAILED STATS ▾' : 'DETAILED STATS ▸');
      setHidden(detailedDrawer, !detailedOpen);
    },
    {
      key: 'ucs:detailed-stats',
      testid: 'detailed-stats-toggle',
      cls: 'ucs-drawer-toggle',
      sound: 'tab',
    },
  );
  setAttr(detailedToggleBtn, 'aria-expanded', 'false');
  setAttr(detailedToggleBtn, 'aria-controls', 'ucs-detailed-stats');

  const extDrawerHost = h('div', { class: 'ucs-ext-drawers', 'data-testid': 'sheet-ext-drawers' });

  const leftCol = h(
    'section',
    { class: 'inv-col-character', 'data-testid': 'inv-col-character', 'aria-label': 'Character & Stats' },
    h(
      'header',
      { class: 'ucs-col-head' },
      h('h3', { class: 'ucs-col-title', text: 'CHARACTER' }),
      h('span', { class: 'ucs-col-code', text: 'K-04' }),
    ),
    rigBox,
    progressionBox,
    coreStatsGrid,
    detailedToggleBtn,
    detailedDrawer,
    extDrawerHost,
  );

  // ---------- Center Column: 6 Paperdoll Slots & Inline Augmentation Socket Drawer ----------
  const doll = h('div', { class: 'doll ucs-doll', role: 'group', 'aria-label': STR.inventory.equipped });
  const socketDrawer = h('div', {
    class: 'ucs-socket-drawer',
    'data-testid': 'augmentation-socket-drawer',
    role: 'region',
    'aria-label': 'Augmentation Socket Drawer',
    hidden: true,
  });

  const centerCol = h(
    'section',
    {
      class: 'inv-col-paperdoll',
      'data-testid': 'inv-col-paperdoll',
      'aria-label': 'Equipped Gear & Augmentations',
    },
    h(
      'header',
      { class: 'ucs-col-head' },
      h('h3', { class: 'ucs-col-title', text: 'EQUIPPED GEAR' }),
      h('span', { class: 'ucs-col-code', text: '6 SLOTS' }),
    ),
    doll,
    socketDrawer,
    viz.el,
  );

  // ---------- Right Column: Bag Controls, Grid/List, Side-by-Side Comparison & Currency Footer ----------
  let activeFilter: BagFilter = 'ALL';
  let activeSort: BagSort = 'RARITY';
  let bagViewMode: 'grid' | 'list' = 'grid';

  const filterButtons = new Map<BagFilter, HTMLButtonElement>();
  const filterRow = h('div', {
    class: 'inv-bag-filters',
    role: 'group',
    'aria-label': 'Filter cargo bay',
  });
  for (const filter of BAG_FILTERS) {
    const btn = ui.button(
      BAG_FILTER_LABELS[filter],
      () => {
        if (activeFilter === filter) return;
        activeFilter = filter;
        applyBagControlChange();
      },
      {
        key: `bag:filter:${filter}`,
        testid: `bag-filter-${filter.toLowerCase()}`,
        cls: 'btn-small inv-filter-pill',
        sound: 'tab',
      },
    );
    setAttr(btn, 'data-filter', filter);
    filterButtons.set(filter, btn);
    filterRow.append(btn);
  }

  const sortBtn = ui.button(
    `SORT: ${activeSort}`,
    () => {
      activeSort = cycleBagSort(activeSort);
      applyBagControlChange();
    },
    {
      key: 'bag:sort',
      testid: 'bag-sort',
      cls: 'btn-small inv-sort-btn',
      sound: 'tab',
    },
  );

  const viewToggleBtn = ui.button(
    'VIEW: GRID',
    () => {
      bagViewMode = bagViewMode === 'grid' ? 'list' : 'grid';
      applyBagControlChange();
    },
    {
      key: 'bag:view',
      testid: 'bag-view-toggle',
      cls: 'btn-small inv-sort-btn',
      sound: 'tab',
    },
  );

  const salvageJunkBtn = ui.button(
    'SALVAGE JUNK (0)',
    () => {
      intents.command({ type: 'salvage_junk' });
    },
    {
      key: 'bag:salvage-junk',
      testid: 'bag-salvage-junk',
      cls: 'btn-small ucs-salvage-btn',
      sound: 'click',
    },
  );

  const bagControls = h(
    'div',
    { class: 'ucs-bag-toolbar', role: 'toolbar', 'aria-label': 'Cargo controls' },
    filterRow,
    h('div', { class: 'ucs-bag-actions' }, sortBtn, viewToggleBtn, salvageJunkBtn),
  );

  const bag = h('div', { class: 'bag ucs-bag', role: 'group', 'aria-label': STR.inventory.bag });
  const inspector = h('div', {
    class: 'inspector ucs-compare-tooltip',
    'data-testid': 'comparison-tooltip',
    'aria-live': 'polite',
  });

  const scripValEl = h('span', { class: 'ucs-currency-val', 'data-testid': 'currency-scrip', text: '0' });
  const tapeValEl = h('span', { class: 'ucs-currency-val', 'data-testid': 'currency-tape', text: '0' });
  const redactionsValEl = h('span', {
    class: 'ucs-currency-val',
    'data-testid': 'currency-redactions',
    text: '0',
  });
  const currencyFooter = h(
    'footer',
    { class: 'ucs-currency-footer', 'data-testid': 'inv-currency-footer' },
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: 'SCRIP' }),
      scripValEl,
    ),
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: 'TAPE & BOLTS' }),
      tapeValEl,
    ),
    h(
      'div',
      { class: 'ucs-currency-item' },
      h('span', { class: 'ucs-currency-label', text: 'REDACTIONS' }),
      redactionsValEl,
    ),
  );

  const bagCountEl = h('span', {
    class: 'ucs-col-code',
    'data-testid': 'bag-count',
    text: `0/${INVENTORY_CAPACITY}`,
  });
  const rightCol = h(
    'section',
    { class: 'inv-col-bag', 'data-testid': 'inv-col-bag', 'aria-label': 'Expandable Bag Inventory' },
    h(
      'header',
      { class: 'ucs-col-head' },
      h('h3', { class: 'ucs-col-title', text: 'CARGO BAG' }),
      bagCountEl,
    ),
    bagControls,
    bag,
    inspector,
    currencyFooter,
  );

  // ---------- Unified 3-Column Primary Panel & Pluggable Tab Bar ----------
  const primaryPanel = h(
    'div',
    {
      class: 'ucs-sheet',
      id: `inv-tab-${PRIMARY_TAB_ID}`,
      role: 'tabpanel',
      'aria-labelledby': `inv-tabbtn-${PRIMARY_TAB_ID}`,
      'data-testid': 'unified-character-sheet',
    },
    leftCol,
    centerCol,
    rightCol,
  );

  let activeTabId = PRIMARY_TAB_ID;
  const tablist = h('div', { class: 'inv-tabs', role: 'tablist', 'aria-label': STR.inventory.heading });
  const extTabPanelsHost = h('div', { class: 'ucs-ext-panels-host' });

  const mountedTabs: MountedExtension[] = [];
  const mountedDrawers: MountedExtension[] = [];

  const primaryTabBtn = ui.button('CHARACTER & GEAR', () => selectTab(PRIMARY_TAB_ID, false), {
    key: `inv:tab:${PRIMARY_TAB_ID}`,
    testid: `sheet-tab-${PRIMARY_TAB_ID}`,
    cls: 'btn-small inv-tab',
    sound: 'tab',
  });
  primaryTabBtn.id = `inv-tabbtn-${PRIMARY_TAB_ID}`;
  setAttr(primaryTabBtn, 'role', 'tab');
  setAttr(primaryTabBtn, 'aria-controls', `inv-tab-${PRIMARY_TAB_ID}`);

  function allTabEntries(): { id: string; button: HTMLButtonElement; panel: HTMLElement }[] {
    const list: { id: string; button: HTMLButtonElement; panel: HTMLElement }[] = [
      { id: PRIMARY_TAB_ID, button: primaryTabBtn, panel: primaryPanel },
    ];
    for (const ext of mountedTabs) {
      if (ext.button) {
        list.push({ id: ext.descriptor.id, button: ext.button, panel: ext.panel });
      }
    }
    return list;
  }

  function handleTabKeydown(tabId: string, e: KeyboardEvent): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const entries = allTabEntries();
    if (entries.length <= 1) return;
    e.preventDefault();
    const idx = entries.findIndex((entry) => entry.id === tabId);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const next = entries[(idx + delta + entries.length) % entries.length];
    if (next) selectTab(next.id, true);
  }

  primaryTabBtn.addEventListener('keydown', (e) => handleTabKeydown(PRIMARY_TAB_ID, e));

  function selectTab(id: string, focus: boolean): void {
    const entries = allTabEntries();
    const target = entries.find((entry) => entry.id === id) ?? entries[0];
    if (!target) return;
    activeTabId = target.id;
    for (const entry of entries) {
      const isSelected = entry.id === activeTabId;
      setAttr(entry.button, 'aria-selected', String(isSelected));
      entry.button.tabIndex = isSelected ? 0 : -1;
      toggleClass(entry.button, 'is-active', isSelected);
      entry.panel.hidden = !isSelected;
    }
    if (focus) target.button.focus({ preventScroll: true });
    syncRigActivity();
    refreshModel();
  }

  function disposeExtensions(list: MountedExtension[]): void {
    for (const ext of list) {
      ext.handle?.dispose?.();
      ext.descriptor.dispose?.();
      ext.panel.remove();
      ext.button?.remove();
    }
    list.length = 0;
  }

  function mountExtensions(): void {
    disposeExtensions(mountedTabs);
    disposeExtensions(mountedDrawers);
    clear(tablist);
    clear(extTabPanelsHost);
    clear(extDrawerHost);

    tablist.append(primaryTabBtn);

    for (const desc of listSheetTabs()) {
      const panel = h('div', {
        class: 'ucs-ext-panel',
        id: `inv-tab-${desc.id}`,
        role: 'tabpanel',
        'aria-labelledby': `inv-tabbtn-${desc.id}`,
        'data-testid': `sheet-ext-tab-panel-${desc.id}`,
        hidden: true,
      });
      const btn = ui.button(desc.label, () => selectTab(desc.id, false), {
        key: `inv:tab:${desc.id}`,
        testid: `sheet-tab-${desc.id}`,
        cls: 'btn-small inv-tab',
        sound: 'tab',
      });
      btn.id = `inv-tabbtn-${desc.id}`;
      setAttr(btn, 'role', 'tab');
      setAttr(btn, 'aria-controls', `inv-tab-${desc.id}`);
      btn.addEventListener('keydown', (e) => handleTabKeydown(desc.id, e));

      const raw = desc.mount({ root: panel, intents, ui });
      let handle: SheetExtensionHandle | null = null;
      if (raw && typeof raw === 'object' && 'nodeType' in raw) {
        panel.append(raw as HTMLElement);
      } else if (raw && typeof raw === 'object') {
        handle = raw as SheetExtensionHandle;
      }

      tablist.append(btn);
      extTabPanelsHost.append(panel);
      mountedTabs.push({ descriptor: desc, button: btn, panel, handle });
    }

    for (const desc of listSheetDrawers()) {
      const panel = h('div', {
        class: 'ucs-ext-drawer',
        'data-testid': `sheet-ext-drawer-${desc.id}`,
      });
      const raw = desc.mount({ root: panel, intents, ui });
      let handle: SheetExtensionHandle | null = null;
      if (raw && typeof raw === 'object' && 'nodeType' in raw) {
        panel.append(raw as HTMLElement);
      } else if (raw && typeof raw === 'object') {
        handle = raw as SheetExtensionHandle;
      }
      extDrawerHost.append(panel);
      mountedDrawers.push({ descriptor: desc, panel, handle });
    }

    selectTab(activeTabId, false);
    if (state) {
      updateMountedExtensions(state);
    }
  }

  function updateMountedExtensions(s: HudState): void {
    for (const ext of mountedTabs) {
      ext.handle?.update?.(s);
      ext.descriptor.update?.(s);
    }
    for (const ext of mountedDrawers) {
      ext.handle?.update?.(s);
      ext.descriptor.update?.(s);
    }
  }

  dialog.body.append(tablist, primaryPanel, extTabPanelsHost);

  let state: HudState | null = null;
  let sig = '';
  let inspected: { kind: 'bag' | 'slot'; id: number; slot?: ItemSlot } | null = null;
  let inspectedSig = '';
  let selectedSocketFrameId: number | null = null;
  let socketDrawerSig = '';
  let preview: Item | null = null;
  let modelSig = '';
  let rigViewport: RigViewport | null = null;
  let rigMountAttempted = false;
  let disposed = false;

  const syncBagToolbar = (): void => {
    for (const filter of BAG_FILTERS) {
      const btn = filterButtons.get(filter);
      if (!btn) continue;
      const isSelected = filter === activeFilter;
      setAttr(btn, 'aria-pressed', String(isSelected));
      toggleClass(btn, 'is-active', isSelected);
    }
    setText(sortBtn, `SORT: ${activeSort}`);
    setAttr(sortBtn, 'data-sort', activeSort);
    setText(viewToggleBtn, `VIEW: ${bagViewMode.toUpperCase()}`);
    toggleClass(bag, 'is-list', bagViewMode === 'list');
    const junkCount = state ? state.items.filter((it) => it.junk === true && it.locked !== true).length : 0;
    setText(salvageJunkBtn, `SALVAGE JUNK (${junkCount})`);
    salvageJunkBtn.disabled = junkCount === 0;
    setAttr(salvageJunkBtn, 'aria-disabled', junkCount === 0 ? 'true' : 'false');
  };

  function applyBagControlChange(): void {
    syncBagToolbar();
    if (!state) return;
    sig = '';
    build(state);
  }

  syncBagToolbar();
  mountExtensions();
  const unsubscribeRegistry = onSheetRegistryChange(() => {
    if (!disposed) mountExtensions();
  });

  function syncRigPreview(s: HudState): void {
    let eqCount = 0;
    for (const slot of ITEM_SLOTS) {
      if (s.equipped[slot]) eqCount += 1;
    }
    const weapon = s.equipped.weapon;
    const weaponClass = weapon?.weaponClass ?? (s.character?.hasWeapon ? s.character.weaponClass : null);
    const weaponLabel = weaponClass ? WEAPON_CLASS_NAMES[weaponClass].toUpperCase() : 'UNARMED';
    setText(rigMetaEl, `${weaponLabel} · ${eqCount}/6`);
    setText(rigFallbackStatus, `${weaponLabel} · ${eqCount}/6 SLOTS`);

    if (rigViewport) {
      rigViewport.sync({
        equipped: s.equipped,
        character: s.character ?? null,
        ailments: s.ailments ?? null,
        hp: s.hp,
        hpMax: s.hpMax,
        qualityTier: s.settings.quality === 'auto' ? 'ultra' : s.settings.quality,
        reducedMotion: s.settings.reducedMotion,
      });
    }
  }

  function ensureRigViewport(): void {
    if (disposed || rigViewport || rigMountAttempted) return;
    rigMountAttempted = true;
    if (!canMountRigCanvas()) {
      setHidden(rigFallback, false);
      return;
    }
    rigViewport = createRigViewport({
      container: rigBox,
      width: 280,
      height: 196,
      reducedMotion: state?.settings.reducedMotion,
    });
    setHidden(rigFallback, true);
    if (state) syncRigPreview(state);
  }

  function syncRigActivity(): void {
    const shouldRun = !disposed && dialog.isOpen() && activeTabId === PRIMARY_TAB_ID;
    if (shouldRun) {
      ensureRigViewport();
      rigViewport?.setActive(true);
      if (state) syncRigPreview(state);
    } else {
      rigViewport?.setActive(false);
    }
  }

  function refreshModel(force = false): void {
    const s = state;
    if (!s || !dialog.isOpen()) return;
    const c = s.character;
    const key = [
      sig,
      c ? `${c.level}.${c.xp}.${c.xpNext}.${c.weaponClass}.${c.chassisProfileId ?? ''}` : '-',
      `${Math.round(s.hp)}.${Math.round(s.hpMax)}.${Math.round(s.energyMax)}.${Math.round(s.friction)}`,
      preview ? itemSig(preview) : '-',
      activeTabId,
    ].join('|');
    if (!force && key === modelSig) return;
    modelSig = key;

    const m = deriveModel(s, preview);
    viz.update(m);

    // Left Column: Progression, Chassis Profile, Core Stats & Detailed Stats Drawer
    const xpNext = Math.max(1, m.info.xpNext);
    const xpPct = Math.max(0, Math.min(100, Math.round((m.info.xp / xpNext) * 100)));
    setText(levelEl, `UNIT LV ${m.info.level}`);
    setText(xpTextEl, `${Math.round(m.info.xp)} / ${Math.round(xpNext)} XP`);
    xpFillEl.style.width = `${xpPct}%`;
    setAttr(xpBarEl, 'aria-valuenow', String(xpPct));
    setText(chassisBadgeEl, `CHASSIS PROFILE: ${formatChassisProfileLabel(m.info.chassisProfileId)}`);

    setText(coreIntegrity.val, `${Math.round(s.hp)} / ${Math.round(s.hpMax)}`);
    setText(coreStamina.val, `${Math.round(s.energyMax)}`);
    setText(coreExpectedHit.val, fmt1(m.current.expected));
    setText(coreArmor.val, `${Math.round(m.stats.armor ?? 0)}`);

    const wc = s.equipped.weapon?.weaponClass ?? m.info.weaponClass;
    const weaponStats = WEAPONS[wc];
    const swingSteps = weaponStats
      ? weaponStats.windup[0] + weaponStats.active[0] + weaponStats.recover[0]
      : 30;
    const baseSwingSec = Math.max(0.1, swingSteps / 60);
    const atkSpeedMult = 1 + (m.stats.attackSpeedPct ?? 0) / 100;
    const attacksPerSec = atkSpeedMult / baseSwingSec;
    const dps = m.current.expected * attacksPerSec;
    const mitPct = m.radar.build[3] ?? 0;
    const movePct = 100 + Math.round(m.stats.moveSpeedPct ?? 0);
    const burnStacks = s.ailments?.burn?.stacks ?? 0;
    const poisonStacks = s.ailments?.poison?.stacks ?? 0;
    const shockStacks = s.ailments?.shock?.stacks ?? 0;

    setText(detailedDps.val, `${fmt1(dps)} /s`);
    setText(
      detailedCrit.val,
      `${Math.round(m.current.critChance * 100)}% · ×${m.current.critMult.toFixed(2)}`,
    );
    setText(detailedArmor.val, `${Math.round(m.stats.armor ?? 0)} (${fmt1(mitPct)}%)`);
    setText(detailedResist.val, `MIT ${fmt1(mitPct)}% · B${burnStacks} P${poisonStacks} S${shockStacks}`);
    setText(detailedMove.val, `${movePct}%`);
    setText(detailedEntropy.val, `${Math.round(s.friction)}%`);
  }

  function setPreview(item: Item | null): void {
    if (item === preview) return;
    preview = item;
    refreshModel();
  }

  function inspect(target: typeof inspected): void {
    inspected = target;
    renderInspector();
    const s = state;
    if (target?.kind === 'bag' && s) {
      const it = s.items.find((i) => i.id === target.id) ?? null;
      setPreview(it);
      viz.focusSlot(it && (ITEM_SLOTS as readonly string[]).includes(it.kind) ? (it.kind as ItemSlot) : null);
    } else {
      setPreview(null);
      viz.focusSlot(target?.slot ?? null);
    }
  }

  function findSocketedFrame(s: HudState, frameId: number | null): Item | null {
    if (frameId === null) return null;
    for (const slot of ITEM_SLOTS) {
      const eq = s.equipped[slot];
      if (eq && eq.id === frameId && eq.sockets) return eq;
    }
    const bagFrame = s.items.find((it) => it.id === frameId && it.sockets);
    return bagFrame ?? null;
  }

  function renderSocketDrawer(): void {
    const s = state;
    if (!s) return;
    const frame = findSocketedFrame(s, selectedSocketFrameId);
    const bagGems = s.items.filter((it) => isGem(it));
    const key = frame ? `${itemSig(frame)}|${bagGems.map((g) => itemSig(g)).join(',')}` : 'closed';
    if (key === socketDrawerSig) return;
    socketDrawerSig = key;

    clear(socketDrawer);
    if (!frame?.sockets) {
      setHidden(socketDrawer, true);
      return;
    }

    setHidden(socketDrawer, false);
    const closeDrawerBtn = ui.button(
      'CLOSE',
      () => {
        selectedSocketFrameId = null;
        renderSocketDrawer();
      },
      { key: 'socket-drawer:close', testid: 'socket-drawer-close', cls: 'btn-small', sound: 'close' },
    );

    socketDrawer.append(
      h(
        'div',
        { class: 'ucs-socket-head' },
        h('span', { class: 'ucs-socket-title', text: `AUGMENTATIONS · ${frame.name.toUpperCase()}` }),
        closeDrawerBtn,
      ),
    );

    for (const socketSlot of ['lens', 'cue'] as const) {
      const mounted = frame.sockets[socketSlot];
      const slotLabel = socketSlot === 'lens' ? 'OPTIC LENS' : 'CUE CORE';
      const row = h(
        'div',
        { class: 'ucs-socket-row', 'data-socket-slot': socketSlot },
        h(
          'div',
          { class: 'ucs-socket-slot-info' },
          h('span', { class: 'ucs-socket-slot-label', text: slotLabel }),
          h('span', {
            class: 'ucs-socket-slot-name',
            text: mounted ? mounted.name : 'EMPTY SOCKET',
          }),
        ),
      );
      if (mounted) {
        row.append(
          ui.button('UNSOCKET', () => intents.command({ type: 'unsocket', frameId: frame.id, socketSlot }), {
            key: `socket-drawer:unsocket:${socketSlot}`,
            testid: `unsocket-${socketSlot}`,
            cls: 'btn-small',
            sound: 'equip',
          }),
        );
      }
      socketDrawer.append(row);
    }

    if (bagGems.length > 0) {
      const candidates = h('div', { class: 'ucs-socket-candidates' });
      for (const gem of bagGems) {
        const tag = gem.kind === 'lens' ? 'LENS' : 'CUE';
        candidates.append(
          ui.button(
            `SOCKET ${tag}: ${gem.name}`,
            () => intents.command({ type: 'socket', frameId: frame.id, gemId: gem.id }),
            {
              key: `socket-drawer:gem:${gem.id}`,
              testid: `socket-gem-${gem.id}`,
              cls: 'btn-small',
              sound: 'equip',
            },
          ),
        );
      }
      socketDrawer.append(candidates);
    }

    if (frame.affixes.length > 0 || frame.effects.length > 0) {
      const affixesBox = h('div', { class: 'ucs-socket-affixes' });
      for (const a of frame.affixes) {
        affixesBox.append(h('span', { text: `${STAT_LABELS[a.stat]} ${fmtDelta(a.value)}` }));
      }
      for (const fx of frame.effects) {
        affixesBox.append(h('span', { text: `EFFECT: ${fx.replace(/_/g, ' ').toUpperCase()}` }));
      }
      socketDrawer.append(affixesBox);
    }
  }

  function renderInspector(): void {
    const s = state;
    if (!s) return;
    let item: Item | null = null;
    let equippedSlot = false;
    if (inspected?.kind === 'bag') item = s.items.find((i) => i.id === inspected?.id) ?? null;
    if (inspected?.kind === 'slot' && inspected.slot) {
      item = s.equipped[inspected.slot];
      equippedSlot = true;
    }
    const slot = item ? (item.kind as string) : '';
    const against =
      item && !equippedSlot && (ITEM_SLOTS as readonly string[]).includes(slot)
        ? s.equipped[slot as ItemSlot]
        : null;

    const keyOf = [
      item ? `${itemSig(item)}.${item.locked ? 'L' : 'U'}.${item.junk ? 'J' : 'N'}` : 'none',
      against ? itemSig(against) : 'no-cmp',
      equippedSlot ? 'eq' : 'bag',
      s.openStation ?? 'none',
      s.currencies.scrip,
    ].join('|');
    if (keyOf === inspectedSig) return;
    inspectedSig = keyOf;

    const restore = keepFocus(inspector);
    clear(inspector);
    if (!item) {
      inspector.append(h('p', { class: 'muted', text: STR.inventory.inspectHint }));
      return;
    }

    const compareGrid = h(
      'div',
      { class: `ucs-compare-grid${against && against.id !== item.id ? '' : ' is-single'}` },
      renderItemPane(equippedSlot ? 'EQUIPPED' : 'SELECTED', item),
    );
    if (against && against.id !== item.id) {
      compareGrid.append(renderItemPane('CURRENTLY EQUIPPED', against));
    }
    inspector.append(compareGrid);

    if (against && against.id !== item.id) {
      const deltas = compareStats(item, against);
      const deltasBox = h('div', { class: 'ucs-deltas', 'data-testid': 'comparison-deltas' });
      if (deltas.length === 0) {
        deltasBox.append(h('div', { class: 'tt-nochange', text: STR.inventory.noChange }));
      } else {
        for (const { stat, delta } of deltas) {
          const isUp = delta > 0;
          deltasBox.append(
            h(
              'div',
              {
                class: `ucs-delta-row ${isUp ? 'is-up' : 'is-down'}`,
                'data-delta-stat': stat,
                'data-delta-dir': isUp ? 'up' : 'down',
              },
              h('span', { 'aria-hidden': 'true', text: isUp ? '▲' : '▼' }),
              h('span', { text: fmtDelta(delta) }),
              h('span', { text: STAT_LABELS[stat] }),
            ),
          );
        }
      }
      inspector.append(deltasBox);
    }

    const buttons: HTMLElement[] = [];
    if (equippedSlot && inspected?.slot) {
      const activeSlot = inspected.slot;
      buttons.push(
        ui.button(STR.actions.unequip, () => intents.command({ type: 'unequip', slot: activeSlot }), {
          key: 'insp:unequip',
          cls: 'btn-small',
          sound: 'equip',
        }),
      );
      if (item.sockets) {
        const frameId = item.id;
        buttons.push(
          ui.button(
            'AUGMENTATIONS',
            () => {
              selectedSocketFrameId = frameId;
              renderSocketDrawer();
            },
            { key: 'insp:sockets', testid: 'insp-sockets', cls: 'btn-small', sound: 'tab' },
          ),
        );
      }
    } else {
      const bagItem = item;
      if ((ITEM_SLOTS as readonly string[]).includes(bagItem.kind)) {
        buttons.push(
          ui.button(STR.actions.equip, () => intents.command({ type: 'equip', itemId: bagItem.id }), {
            key: 'insp:equip',
            cls: 'btn-small',
            sound: 'equip',
          }),
        );
      }
      buttons.push(
        ui.button(
          bagItem.locked ? 'UNLOCK' : 'LOCK',
          () => intents.command({ type: 'toggle_lock', itemId: bagItem.id }),
          { key: 'insp:lock', testid: 'insp-lock', cls: 'btn-small', sound: 'click' },
        ),
      );
      buttons.push(
        ui.button(
          bagItem.junk ? 'UNJUNK' : 'MARK JUNK',
          () => intents.command({ type: 'toggle_junk', itemId: bagItem.id }),
          {
            key: 'insp:junk',
            testid: 'insp-junk',
            cls: 'btn-small',
            sound: 'click',
            disabled: bagItem.locked === true,
          },
        ),
      );
    }
    buttons.push(...itemActionButtons({ ui, intents, s }, item, 'insp', equippedSlot));
    inspector.append(actionBar(buttons));
    restore();
  }

  function build(s: HudState): void {
    const restore = keepFocus(dialog.body);
    clear(doll);
    for (const slot of ITEM_SLOTS) {
      const it = s.equipped[slot];
      const cell = h('button', {
        type: 'button',
        class: `cell slot slot-${slot}${it ? '' : ' cell-empty'}${it && selectedSocketFrameId === it.id ? ' is-selected' : ''}`,
        'data-key': `slot:${slot}`,
        'data-slot': slot,
        'data-tier': it ? it.tier : null,
        'aria-label': it
          ? `${STR.slots[slot]}: ${it.name}, ILV ${it.level}, ${tierBadge(it).textContent ?? ''}`
          : `${STR.slots[slot]}: ${STR.inventory.emptySlot}`,
      });
      const topRow = h(
        'div',
        { class: 'ucs-slot-top' },
        h('span', { class: 'slot-name', text: STR.slots[slot] }),
      );
      if (it) {
        topRow.append(h('span', { class: 'ucs-slot-ilv', text: `ILV ${it.level}` }));
      }
      cell.append(topRow);

      if (it) {
        cell.style.setProperty('--tier', tierCss(it));
        cell.style.setProperty('--rarity-color', rarityVar(it.tier));
        const mainRow = h(
          'div',
          { class: 'ucs-slot-main' },
          itemIcon(it, 24),
          h('span', { class: 'cell-name', text: shortName(it.name) }),
        );
        if (it.sockets) {
          mainRow.append(
            h('span', {
              class: 'ucs-slot-pips',
              'data-testid': `slot-socket-pips-${slot}`,
              text: socketPipsText(it),
            }),
          );
        }
        cell.append(mainRow);
        cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
        if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
      } else {
        cell.append(
          slotIcon(slot, 24),
          h('span', { class: 'cell-name muted', text: STR.inventory.emptySlot }),
        );
      }

      cell.addEventListener('click', () => {
        if (!it) {
          ui.sound('deny');
          return;
        }
        inspect({ kind: 'slot', id: it.id, slot });
        if (it.sockets) {
          selectedSocketFrameId = it.id;
          ui.sound('tab');
          renderSocketDrawer();
        } else {
          ui.sound('equip');
          intents.command({ type: 'unequip', slot });
        }
      });
      cell.addEventListener('dblclick', () => {
        if (!it) return;
        ui.sound('equip');
        intents.command({ type: 'unequip', slot });
      });
      cell.addEventListener('mouseenter', () => {
        ui.sound('hover');
        inspect(it ? { kind: 'slot', id: it.id, slot } : null);
      });
      cell.addEventListener('focus', () => inspect(it ? { kind: 'slot', id: it.id, slot } : null));
      doll.append(cell);
    }

    clear(bag);
    const cells = buildBagGridCells(s.items, activeFilter, activeSort, INVENTORY_CAPACITY);
    let visibleCount = 0;
    for (const cellData of cells) {
      const it = cellData.item;
      if (!it) {
        if (bagViewMode === 'grid') {
          bag.append(h('div', { class: 'cell cell-empty', 'aria-hidden': 'true' }));
        }
        continue;
      }
      visibleCount += 1;
      const cell = h('button', {
        type: 'button',
        class: `cell bag-item${it.locked ? ' is-locked' : ''}${it.junk ? ' is-junk' : ''}`,
        'data-key': `bag:${it.id}`,
        'data-item-id': it.id,
        'data-tier': it.tier,
        'data-locked': it.locked ? 'true' : null,
        'data-junk': it.junk ? 'true' : null,
        'aria-label': `${it.name}, ILV ${it.level}, ${tierBadge(it).textContent ?? ''}${it.locked ? ', locked' : ''}${it.junk ? ', junk' : ''}. ${STR.inventory.equipHint}`,
      });
      cell.style.setProperty('--tier', tierCss(it));
      cell.style.setProperty('--rarity-color', rarityVar(it.tier));
      cell.append(itemIcon(it, 24));
      cell.append(
        h('span', { class: 'cell-name', text: bagViewMode === 'list' ? it.name : shortName(it.name) }),
      );
      cell.append(h('span', { class: 'cell-ilv', text: `ILV ${it.level}` }));
      cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
      if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
      if (it.locked) cell.append(h('span', { class: 'cell-lock', 'aria-hidden': 'true', text: 'LOCK' }));
      if (it.junk && !it.locked)
        cell.append(h('span', { class: 'cell-junk', 'aria-hidden': 'true', text: 'JUNK' }));

      const activateBagItem = () => {
        if (isGem(it)) {
          const frames = ownedFrames(s);
          if (frames[0]) {
            selectedSocketFrameId = frames[0].id;
            renderSocketDrawer();
          }
          inspect({ kind: 'bag', id: it.id });
          ui.sound('tab');
          return;
        }
        ui.sound('equip');
        intents.command({ type: 'equip', itemId: it.id });
      };

      cell.addEventListener('click', activateBagItem);
      cell.addEventListener('dblclick', activateBagItem);
      cell.addEventListener('mouseenter', () => {
        ui.sound('hover');
        inspect({ kind: 'bag', id: it.id });
      });
      cell.addEventListener('focus', () => inspect({ kind: 'bag', id: it.id }));
      cell.addEventListener('mouseleave', () => {
        if (document.activeElement !== cell) setPreview(null);
      });
      cell.addEventListener('blur', () => setPreview(null));
      bag.append(cell);
    }

    if (s.items.length === 0) {
      bag.append(h('p', { class: 'bag-empty muted', text: STR.inventory.empty }));
    } else if (visibleCount === 0) {
      bag.append(
        h('p', {
          class: 'bag-empty muted',
          text: `No items match ${BAG_FILTER_LABELS[activeFilter]}.`,
        }),
      );
    }

    setText(bagCountEl, `${s.items.length}/${INVENTORY_CAPACITY}`);
    setText(scripValEl, String(Math.floor(s.currencies.scrip)));
    setText(tapeValEl, String(Math.floor(s.currencies.tape)));
    setText(redactionsValEl, String(Math.floor(s.currencies.redactions)));
    syncBagToolbar();
    restore();
  }

  return {
    dialog,
    isOpen: () => dialog.isOpen(),
    setOpen: (o) => {
      if (disposed) return;
      if (o && !dialog.isOpen()) selectTab(activeTabId, false);
      dialog.setOpen(o);
      ticker.setOpen(o);
      syncRigActivity();
      if (!o) {
        preview = null;
        modelSig = '';
      }
    },
    update(s) {
      if (disposed) return;
      state = s;
      if (!dialog.isOpen()) return;
      const next = [
        ITEM_SLOTS.map((k) => (s.equipped[k] ? itemSig(s.equipped[k] as Item) : '-')).join(','),
        s.items.map((it) => `${itemSig(it)}.${it.locked ? 'L' : 'U'}.${it.junk ? 'J' : 'N'}`).join(','),
        `${Math.floor(s.currencies.scrip)}.${Math.floor(s.currencies.tape)}.${Math.floor(s.currencies.redactions)}`,
        activeFilter,
        activeSort,
        bagViewMode,
      ].join('|');
      if (next !== sig) {
        sig = next;
        build(s);
        if (preview && !s.items.some((i) => i.id === preview?.id)) preview = null;
      }
      syncRigPreview(s);
      refreshModel();
      renderSocketDrawer();
      renderInspector();
      updateMountedExtensions(s);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribeRegistry();
      disposeExtensions(mountedTabs);
      disposeExtensions(mountedDrawers);
      rigViewport?.dispose();
      rigViewport = null;
      ticker.setOpen(false);
      dialog.dispose();
    },
  };
}
