/** The items of the bag, filtered and sorted, as a grid or as a list. */

import { INVENTORY_CAPACITY, type Item } from '../../../sim/items';
import { buildBagGridCells } from '../character/bagLogic';
import { h, setAttr } from '../dom';
import { tierPips } from '../icons';
import { isGem, ownedFrames } from '../itemActions';
import { itemSig, tierCss, tierName } from '../itemview';
import { tierVar } from '../rarity';
import type { HudState } from '../state';
import { STR } from '../strings';
import type { BagToolbar } from './bagToolbar';
import type { CellActions } from './cellActions';
import { BAG_FILTER_LABELS } from './itemText';
import { itemPortrait } from './portrait';

function appearance(item: Item): string {
  return `${item.base}|${item.kind}|${item.weaponClass}|${item.tier}|${item.level}|${item.calibration}|${!!item.locked}|${!!item.junk}|${item.name}`;
}

export function bagSignature(items: readonly Item[]): string {
  let signature = '';
  for (const item of items) signature += `${itemSig(item)}:${!!item.locked}:${!!item.junk};`;
  return signature;
}

function mountCell(id: number, actions: CellActions, getState: () => HudState | null) {
  const { ui, intents, sockets, inspect, hover } = actions;
  const cell = h('button', { type: 'button', 'data-key': `bag:${id}`, 'data-item-id': id });
  const activateBagItem = () => {
    const s = getState();
    const it = s?.items.find((item) => item.id === id);
    if (!s || !it) return;
    if (isGem(it)) {
      const frames = ownedFrames(s);
      if (frames[0]) sockets.open(frames[0].id);
      inspect({ kind: 'bag', id });
      ui.sound('tab');
      return;
    }
    ui.sound('equip');
    intents.command({ type: 'equip', itemId: id });
  };

  cell.addEventListener('click', () => inspect({ kind: 'bag', id }));
  cell.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) activateBagItem();
    } else if (event.code === 'KeyL') {
      event.preventDefault();
      if (!event.repeat) {
        ui.sound('click');
        intents.command({ type: 'toggle_lock', itemId: id });
      }
    } else if (event.key === 'Delete') {
      event.preventDefault();
      if (!event.repeat) {
        ui.sound('click');
        intents.command({ type: 'toggle_junk', itemId: id });
      }
    }
  });
  cell.addEventListener('dblclick', activateBagItem);
  let hovered = false;
  cell.addEventListener('mouseenter', () => {
    hovered = true;
    ui.sound('hover');
    hover({ kind: 'bag', id });
  });
  cell.addEventListener('focus', () => inspect({ kind: 'bag', id }));
  cell.addEventListener('mouseleave', () => {
    hovered = false;
    if (document.activeElement !== cell) actions.leaveBagItem(id);
  });
  cell.addEventListener('blur', () => {
    if (!hovered) actions.leaveBagItem(id);
  });

  return { cell, signature: '' };
}

function paintCell(cell: HTMLButtonElement, it: Item) {
  cell.className = `cell bag-item${it.locked ? ' is-locked' : ''}${it.junk ? ' is-junk' : ''}`;
  cell.dataset.tier = String(it.tier);
  setAttr(cell, 'data-locked', it.locked ? 'true' : null);
  setAttr(cell, 'data-junk', it.junk ? 'true' : null);
  cell.replaceChildren();
  cell.style.setProperty('--tier', tierCss(it));
  cell.style.setProperty('--rarity-color', tierVar(it.tier));
  cell.append(itemPortrait(it, 24));
  cell.append(h('span', { class: 'cell-name', text: it.name }));
  cell.append(h('span', { class: 'cell-ilv', text: `ILV ${it.level}` }));
  cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
  if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
  if (it.locked) cell.append(h('span', { class: 'cell-lock', 'aria-hidden': 'true', text: 'LOCK' }));
  if (it.junk && !it.locked)
    cell.append(h('span', { class: 'cell-junk', 'aria-hidden': 'true', text: 'JUNK' }));

  cell.append(
    h('span', {
      class: 'slot-details',
      text: `${it.name}, ILV ${it.level}, ${tierPips(it.tier) + tierName(it)}${it.locked ? ', locked' : ''}${it.junk ? ', junk' : ''}. ${STR.inventory.equipHint}`,
    }),
  );
}

// The bag is available before the lazy D3 charts load. Keep one button per visible item ID.
export function createBagCells(
  bag: HTMLElement,
  toolbar: BagToolbar,
  actions: CellActions,
  getState: () => HudState | null,
) {
  const mounted = new Map<number, ReturnType<typeof mountCell>>();
  const blanks: HTMLElement[] = [];
  const visible = new Set<number>();
  const message = h('p', { class: 'bag-empty muted' });
  return (s: HudState) => {
    const filter = toolbar.filter();
    const mode = toolbar.viewMode();
    const cells = buildBagGridCells(s.items, filter, toolbar.sort(), INVENTORY_CAPACITY);
    visible.clear();
    for (const { item } of cells) if (item) visible.add(item.id);
    // Drop departed keys before ordering survivors so one removal doesn't move every sibling.
    for (const [id, view] of mounted) {
      if (visible.has(id)) continue;
      view.cell.remove();
      mounted.delete(id);
    }
    message.remove();
    for (let i = 0; i < visible.size; i++) blanks[i]?.remove();
    let cursor = bag.firstElementChild;
    function place(node: HTMLElement) {
      if (cursor === node) cursor = cursor.nextElementSibling;
      else bag.insertBefore(node, cursor);
    }
    for (const { item, index } of cells) {
      if (!item) {
        if (mode === 'grid') {
          blanks[index] ??= h('div', { class: 'cell cell-empty', 'aria-hidden': 'true' });
          place(blanks[index]);
        }
        continue;
      }
      let view = mounted.get(item.id);
      if (!view) {
        view = mountCell(item.id, actions, getState);
        mounted.set(item.id, view);
      }
      const signature = `${mode}|${appearance(item)}`;
      if (view.signature !== signature) {
        paintCell(view.cell, item);
        view.signature = signature;
      }
      place(view.cell);
    }
    if (!visible.size) {
      message.textContent = s.items.length
        ? `No items match ${BAG_FILTER_LABELS[filter]}.`
        : STR.inventory.empty;
      place(message);
    }
    while (cursor) {
      const next = cursor.nextElementSibling;
      cursor.remove();
      cursor = next;
    }
  };
}
