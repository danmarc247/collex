/**
 * Inventory and character panel: paper-doll equipped slots, 40-cell bag, stat sheet and an
 * inspector (tooltip) that follows hover and focus and carries the context action buttons.
 * Activating a bag cell sends equip; activating an equipped slot sends unequip.
 */

import type { Item, ItemSlot, StatKey } from '../../sim/items/types';
import { INVENTORY_CAPACITY, ITEM_SLOTS, STAT_KEYS } from '../../sim/items/types';
import { createDialog, type Dialog, keepFocus } from './dialog';
import { clear, h } from './dom';
import { tierPips } from './icons';
import { createInventoryViz } from './inventoryViz';
import { actionBar, itemActionButtons } from './itemActions';
import { itemSig, tierBadge, tierCss, tooltipBody } from './itemview';
import type { HudIntents, HudState } from './state';
import { fmtNum, STAT_LABELS, STR } from './strings';
import type { Ui } from './ui';

function shortName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 1) return name.slice(0, 7);
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export interface InventoryPanel {
  dialog: Dialog;
  update(s: HudState): void;
  setOpen(open: boolean): void;
  isOpen(): boolean;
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

  const doll = h('div', { class: 'doll', role: 'group', 'aria-label': STR.inventory.equipped });
  const viz = createInventoryViz();
  const bag = h('div', { class: 'bag', role: 'group', 'aria-label': STR.inventory.bag });
  const sheetEl = h('dl', { class: 'sheet' });
  const inspector = h('div', { class: 'inspector', 'aria-live': 'polite' });
  const left = h(
    'div',
    { class: 'inv-col' },
    h('h3', { text: STR.inventory.equipped }),
    viz.el,
    doll,
    h('h3', { text: STR.inventory.sheet }),
    sheetEl,
  );
  const mid = h('div', { class: 'inv-col inv-bag-col' }, h('h3', { text: STR.inventory.bag }), bag);
  const right = h('div', { class: 'inv-col inv-inspect' }, inspector);
  dialog.body.append(left, mid, right);

  let state: HudState | null = null;
  let sig = '';
  let inspected: { kind: 'bag' | 'slot'; id: number; slot?: ItemSlot } | null = null;
  let inspectedSig = '';

  function inspect(target: typeof inspected): void {
    inspected = target;
    renderInspector();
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
    const keyOf = `${item ? itemSig(item) : 'none'}|${equippedSlot}|${s.openStation}|${s.currencies.scrip}`;
    if (keyOf === inspectedSig) return;
    inspectedSig = keyOf;
    const restore = keepFocus(inspector);
    clear(inspector);
    if (!item) {
      inspector.append(h('p', { class: 'muted', text: STR.inventory.inspectHint }));
      return;
    }
    const slot = item.kind as string;
    const against =
      !equippedSlot && (ITEM_SLOTS as readonly string[]).includes(slot) ? s.equipped[slot as ItemSlot] : null;
    inspector.append(tooltipBody(item, against));
    const buttons = [
      ...(equippedSlot
        ? [
            ui.button(
              STR.actions.unequip,
              () => intents.command({ type: 'unequip', slot: inspected?.slot as ItemSlot }),
              { key: 'insp:unequip', cls: 'btn-small', sound: 'equip' },
            ),
          ]
        : [
            ui.button(
              STR.actions.equip,
              () => intents.command({ type: 'equip', itemId: (item as Item).id }),
              { key: 'insp:equip', cls: 'btn-small', sound: 'equip' },
            ),
          ]),
      ...itemActionButtons({ ui, intents, s }, item, 'insp', equippedSlot),
    ];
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
        class: `cell slot slot-${slot}${it ? '' : ' cell-empty'}`,
        'data-key': `slot:${slot}`,
        'data-slot': slot,
        'aria-label': it
          ? `${STR.slots[slot]}: ${it.name}, ${tierBadge(it).textContent ?? ''}. ${STR.inventory.unequipHint}`
          : `${STR.slots[slot]}: ${STR.inventory.emptySlot}`,
      });
      cell.append(h('span', { class: 'slot-name', text: STR.slots[slot] }));
      if (it) {
        cell.style.setProperty('--tier', tierCss(it));
        cell.append(h('span', { class: 'cell-name', text: shortName(it.name) }));
        cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
      } else cell.append(h('span', { class: 'cell-name muted', text: STR.inventory.emptySlot }));
      cell.addEventListener('click', () => {
        if (!it) {
          ui.sound('deny');
          return;
        }
        ui.sound('equip');
        intents.command({ type: 'unequip', slot });
      });
      const look = () => {
        ui.sound('hover');
        inspect(it ? { kind: 'slot', id: it.id, slot } : null);
      };
      cell.addEventListener('mouseenter', look);
      cell.addEventListener('focus', () => inspect(it ? { kind: 'slot', id: it.id, slot } : null));
      doll.append(cell);
    }
    clear(bag);
    for (let i = 0; i < INVENTORY_CAPACITY; i++) {
      const it = s.items[i];
      if (!it) {
        bag.append(h('div', { class: 'cell cell-empty', 'aria-hidden': 'true' }));
        continue;
      }
      const cell = h('button', {
        type: 'button',
        class: 'cell bag-item',
        'data-key': `bag:${it.id}`,
        'data-item-id': it.id,
        'data-tier': it.tier,
        'aria-label': `${it.name}, ${tierBadge(it).textContent ?? ''}. ${STR.inventory.equipHint}`,
      });
      cell.style.setProperty('--tier', tierCss(it));
      cell.append(h('span', { class: 'cell-name', text: shortName(it.name) }));
      cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
      if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
      cell.addEventListener('click', () => {
        ui.sound('equip');
        intents.command({ type: 'equip', itemId: it.id });
      });
      cell.addEventListener('mouseenter', () => {
        ui.sound('hover');
        inspect({ kind: 'bag', id: it.id });
      });
      cell.addEventListener('focus', () => inspect({ kind: 'bag', id: it.id }));
      bag.append(cell);
    }
    if (s.items.length === 0) bag.append(h('p', { class: 'bag-empty muted', text: STR.inventory.empty }));
    clear(sheetEl);
    for (const k of STAT_KEYS as readonly StatKey[]) {
      const v = s.sheet[k];
      if (!v) continue;
      sheetEl.append(h('dt', { text: STAT_LABELS[k] }), h('dd', { text: fmtNum(v) }));
    }
    restore();
  }

  return {
    dialog,
    isOpen: () => dialog.isOpen(),
    setOpen: (o) => dialog.setOpen(o),
    update(s) {
      state = s;
      if (!dialog.isOpen()) return;
      const next = [
        ITEM_SLOTS.map((k) => (s.equipped[k] ? itemSig(s.equipped[k] as Item) : '-')).join(','),
        s.items.map(itemSig).join(','),
        Object.entries(s.sheet)
          .map(([k, v]) => `${k}${v}`)
          .join(','),
      ].join('|');
      if (next !== sig) {
        sig = next;
        build(s);
        viz.update(s);
      }
      renderInspector();
    },
  };
}
