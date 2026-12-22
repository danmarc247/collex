/** The inventory dialog: three columns, tabs, and which item is inspected or previewed. */

import { ITEM_SLOTS, type Item, type ItemSlot } from '../../../sim/items';
import { deriveModel } from '../character/model';
import { onSheetRegistryChange } from '../character/sheetRegistry';
import { createTicker } from '../character/ticker';
import { createDialog, keepFocus } from '../dialog';
import { h } from '../dom';
import { itemSig } from '../itemview';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { renderBag } from './bagCells';
import { createBagColumn } from './bagColumn';
import { createBagToolbar } from './bagToolbar';
import type { CellActions, Inspected } from './cellActions';
import { createCharacterColumn } from './characterColumn';
import { renderDoll } from './dollCells';
import { createInspector } from './inspector';
import { createLazyCharts } from './lazyCharts';
import { createRigPreview } from './rigPreview';
import { createSheetTabs, PRIMARY_TAB_ID } from './sheetTabs';
import { createSocketDrawer } from './socketDrawer';
import type { InventoryPanel } from './types';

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
  const vizPlace = h('div', { class: 'inv-viz-place' });

  let state: HudState | null = null;
  let sig = '';
  let preview: Item | null = null;
  let modelSig = '';
  let disposed = false;
  const getState = () => state;

  const column = createCharacterColumn(ui);
  const waterfallPlace = h('div');
  column.detailedDrawer.append(waterfallPlace);
  const charts = createLazyCharts(ticker, { viz: vizPlace, waterfall: waterfallPlace });
  const rig = createRigPreview(column, () => disposed, getState);

  const doll = h('div', { class: 'doll ucs-doll', role: 'group', 'aria-label': STR.inventory.equipped });
  const sockets = createSocketDrawer(ui, intents, getState);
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
    sockets.el,
    vizPlace,
  );

  const bag = h('div', {
    class: 'bag ucs-bag',
    tabindex: '0',
    role: 'group',
    'aria-label': STR.inventory.bag,
  });
  const toolbar = createBagToolbar(ui, intents, bag, getState, () => {
    if (!state) return;
    sig = '';
    build(state);
  });
  const bagColumn = createBagColumn(toolbar.el, bag);
  const inspector = createInspector(bagColumn.inspector, {
    ui,
    intents,
    getState,
    openSockets: sockets.open,
  });
  let selectedBagId: number | null = null;
  const cellActions: CellActions = {
    ui,
    intents,
    sockets,
    inspect,
    hover(target) {
      if (selectedBagId === null || (target?.kind === 'bag' && target.id === selectedBagId))
        showInspection(target);
    },
    leaveBagItem(id) {
      if (preview?.id !== id) return;
      if (selectedBagId === null) showInspection(null);
      else setPreview(null);
    },
  };

  const primaryPanel = h(
    'div',
    {
      class: 'ucs-sheet',
      id: `inv-tab-${PRIMARY_TAB_ID}`,
      role: 'tabpanel',
      'aria-labelledby': `inv-tabbtn-${PRIMARY_TAB_ID}`,
      'data-testid': 'unified-character-sheet',
    },
    column.el,
    centerCol,
    bagColumn.el,
  );

  const tabs = createSheetTabs({
    ui,
    intents,
    primaryPanel,
    extDrawerHost: column.extDrawerHost,
    getState,
    onSelect() {
      syncRigActivity();
      refreshModel();
    },
  });
  dialog.body.append(tabs.tablist, primaryPanel, tabs.panelsHost);

  toolbar.sync();
  tabs.mountExtensions();
  const unsubscribeRegistry = onSheetRegistryChange(() => {
    if (!disposed) tabs.mountExtensions();
  });

  function syncRigActivity(): void {
    rig.setRunning(!disposed && dialog.isOpen() && tabs.isPrimary());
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
      tabs.activeTabId(),
    ].join('|');
    if (!force && key === modelSig) return;
    modelSig = key;

    const m = deriveModel(s, preview);
    charts.update(m);
    column.update(s, m);
  }

  function setPreview(item: Item | null): void {
    if (item === preview) return;
    preview = item;
    refreshModel();
  }

  function inspect(target: Inspected): void {
    selectedBagId = target?.kind === 'bag' ? target.id : null;
    showInspection(target);
  }

  function showInspection(target: Inspected): void {
    inspector.show(target);
    const s = state;
    if (target?.kind === 'bag' && s) {
      const it = s.items.find((i) => i.id === target.id) ?? null;
      setPreview(it);
      charts.focusSlot(
        it && (ITEM_SLOTS as readonly string[]).includes(it.kind) ? (it.kind as ItemSlot) : null,
      );
    } else {
      setPreview(null);
      charts.focusSlot(target?.slot ?? null);
    }
  }

  function build(s: HudState): void {
    const restore = keepFocus(dialog.body);
    renderDoll(doll, s, cellActions);
    renderBag(bag, s, toolbar, cellActions);
    bagColumn.showCounts(s);
    toolbar.sync();
    restore();
  }

  return {
    dialog,
    isOpen: () => dialog.isOpen(),
    setOpen: (o) => {
      if (disposed) return;
      if (o && !dialog.isOpen()) tabs.refresh();
      if (o) void charts.load();
      dialog.setOpen(o);
      ticker.setOpen(o);
      syncRigActivity();
      if (!o) {
        selectedBagId = null;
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
        toolbar.filter(),
        toolbar.sort(),
        toolbar.viewMode(),
      ].join('|');
      if (next !== sig) {
        sig = next;
        build(s);
        const inspectedId = selectedBagId ?? preview?.id;
        if (inspectedId !== undefined && !s.items.some((i) => i.id === inspectedId)) inspect(null);
      }
      rig.sync(s);
      refreshModel();
      sockets.render();
      inspector.render();
      tabs.update(s);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribeRegistry();
      charts.dispose();
      tabs.dispose();
      rig.dispose();
      ticker.setOpen(false);
      ticker.dispose();
      dialog.dispose();
    },
  };
}
