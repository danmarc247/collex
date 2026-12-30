/** The inventory dialog: three columns, tabs, and which item is inspected or previewed. */

import { ITEM_SLOTS, type Item, type ItemSlot } from '../../../sim/items';
import { onSheetRegistryChange } from '../character/sheetRegistry';
import { createTicker } from '../character/ticker';
import { createDialog, keepFocus } from '../dialog';
import { h, setHidden } from '../dom';
import { equipmentSig } from '../itemview';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { bagSignature, createBagCells } from './bagCells';
import { createBagColumn } from './bagColumn';
import { createBagToolbar } from './bagToolbar';
import type { CellActions, Inspected } from './cellActions';
import { createCharacterColumn } from './characterColumn';
import { createCharacterUpdates } from './characterUpdates';
import { renderDoll } from './dollCells';
import { createInspector } from './inspector';
import { createLazyCharts } from './lazyCharts';
import { createPinnedItem } from './pinnedItem';
import { createRehearsal } from './rehearsal';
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
  let bagKey: string | undefined;
  let dollKey: string | undefined;
  let preview: Item | null = null;
  let equipmentKey = '';
  let disposed = false;
  const getState = () => state;

  const column = createCharacterColumn(ui);
  const waterfallPlace = h('div');
  column.detailedDrawer.append(waterfallPlace);
  const charts = createLazyCharts(ticker, { viz: vizPlace, waterfall: waterfallPlace });
  const characterUpdates = createCharacterUpdates(charts.update, column.update);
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
    column.build,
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
    const restore = keepFocus(dialog.body);
    renderBag(state);
    restore();
  });
  const bagColumn = createBagColumn(toolbar.el, bag);
  const inspector = createInspector(bagColumn.inspector, {
    ui,
    intents,
    getState,
    openSockets: sockets.open,
    compare: characterUpdates.compare,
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

  const renderBag = createBagCells(bag, toolbar, cellActions, getState);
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

  const pinned = createPinnedItem(primaryPanel);
  const tabs = createSheetTabs({
    ui,
    intents,
    primaryPanel,
    extDrawerHost: column.extDrawerHost,
    getState,
    onSelect() {
      syncSheetActivity();
      refreshModel();
    },
  });
  dialog.body.append(tabs.tablist, primaryPanel, tabs.panelsHost);

  toolbar.sync();
  tabs.mountExtensions();
  const unsubscribeRegistry = onSheetRegistryChange(() => {
    if (!disposed) tabs.mountExtensions();
  });

  function syncSheetActivity(): void {
    const active = !disposed && dialog.isOpen() && tabs.isPrimary();
    ticker.setOpen(active);
    rig.setRunning(active);
  }

  function refreshModel(): void {
    if (state && dialog.isOpen()) characterUpdates.update(state, preview, equipmentKey);
  }

  function setPreview(item: Item | null): void {
    if (item === preview) return;
    preview = item;
    refreshModel();
  }

  function inspect(target: Inspected): void {
    selectedBagId = target?.kind === 'bag' ? target.id : null;
    showInspection(target);
    pinned.show(target);
  }

  function showInspection(target: Inspected): void {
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
    inspector.show(target);
  }

  function syncCells(s: HudState): (() => void) | undefined {
    const nextBag = bagSignature(s.items);
    const nextDoll = `${equipmentKey}|${sockets.selectedId()}`;
    if (nextBag === bagKey && nextDoll === dollKey) return;
    const restore = dialog.isOpen() ? keepFocus(dialog.body) : undefined;
    if (nextDoll !== dollKey) {
      dollKey = nextDoll;
      renderDoll(doll, s, cellActions);
      pinned.dress(s);
    }
    if (nextBag !== bagKey) {
      bagKey = nextBag;
      renderBag(s);
      toolbar.sync();
      const inspectedId = selectedBagId ?? preview?.id;
      if (inspectedId !== undefined && !s.items.some((i) => i.id === inspectedId)) inspect(null);
      else if (preview) preview = s.items.find((item) => item.id === preview?.id) ?? null;
    }
    pinned.refresh();
    return restore;
  }

  const rehearsal = createRehearsal(dialog.el);
  rehearsal.start();

  let filled = false;
  /** Fills the closed panel as play begins, while the picture is still being prepared, and paints it with its content. */
  async function fillAhead(s: HudState): Promise<void> {
    filled = true;
    equipmentKey = equipmentSig(s.equipped);
    syncCells(s)?.();
    // Nothing was seen yet: the slots are drawn again on opening, and none counts as changed.
    pinned.reset();
    dollKey = undefined;
    characterUpdates.update(s, null, equipmentKey);
    rehearsal.start();
    await charts.load();
    if (!disposed && !dialog.isOpen()) rehearsal.start();
  }

  return {
    dialog,
    isOpen: () => dialog.isOpen(),
    setOpen: (o) => {
      if (disposed) return;
      if (o && !dialog.isOpen()) tabs.refresh();
      if (o) {
        rehearsal.stop();
        void charts.load();
      }
      dialog.setOpen(o);
      syncSheetActivity();
      if (!o) {
        selectedBagId = null;
        preview = null;
        pinned.reset();
        characterUpdates.reset();
      }
    },
    update(s) {
      if (disposed) return;
      state = s;
      rig.prepare(s.flow);
      if (!dialog.isOpen()) {
        if (!filled && s.flow === 'playing') void fillAhead(s);
        return;
      }
      const stage = s.onboardingStage ?? 3;
      setHidden(sockets.el, stage <= 1);
      setHidden(vizPlace, stage <= 2);
      toolbar.sync();
      bagColumn.showCounts(s);
      equipmentKey = equipmentSig(s.equipped);
      const restore = syncCells(s);
      rig.sync(s);
      refreshModel();
      // Restoring a moved cell fires focus and reads the comparison immediately.
      restore?.();
      sockets.render();
      inspector.render();
      tabs.update(s);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribeRegistry();
      rehearsal.stop();
      charts.dispose();
      tabs.dispose();
      rig.dispose();
      ticker.setOpen(false);
      ticker.dispose();
      dialog.dispose();
    },
  };
}
