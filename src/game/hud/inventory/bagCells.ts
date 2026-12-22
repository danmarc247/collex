/** The items of the bag, filtered and sorted, as a grid or as a list. */

import { INVENTORY_CAPACITY } from '../../../sim/items';
import { buildBagGridCells } from '../character/bagLogic';
import { clear, h } from '../dom';
import { tierPips } from '../icons';
import { isGem, ownedFrames } from '../itemActions';
import { itemIcon } from '../itemIcons';
import { tierBadge, tierCss } from '../itemview';
import type { HudState } from '../state';
import { STR } from '../strings';
import type { BagToolbar } from './bagToolbar';
import type { CellActions } from './cellActions';
import { BAG_FILTER_LABELS, rarityVar, shortName } from './itemText';

export function renderBag(bag: HTMLElement, s: HudState, toolbar: BagToolbar, actions: CellActions): void {
  const { ui, intents, sockets, inspect, hover } = actions;
  const activeFilter = toolbar.filter();
  const bagViewMode = toolbar.viewMode();
  clear(bag);
  const cells = buildBagGridCells(s.items, activeFilter, toolbar.sort(), INVENTORY_CAPACITY);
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

    cell.append(
      h('span', {
        class: 'slot-details',
        text: `${it.name}, ILV ${it.level}, ${tierBadge(it).textContent ?? ''}${it.locked ? ', locked' : ''}${it.junk ? ', junk' : ''}. ${STR.inventory.equipHint}`,
      }),
    );
    const activateBagItem = () => {
      if (isGem(it)) {
        const frames = ownedFrames(s);
        if (frames[0]) sockets.open(frames[0].id);
        inspect({ kind: 'bag', id: it.id });
        ui.sound('tab');
        return;
      }
      ui.sound('equip');
      intents.command({ type: 'equip', itemId: it.id });
    };

    cell.addEventListener('click', () => inspect({ kind: 'bag', id: it.id }));
    cell.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) activateBagItem();
    });
    cell.addEventListener('dblclick', activateBagItem);
    let hovered = false;
    cell.addEventListener('mouseenter', () => {
      hovered = true;
      ui.sound('hover');
      hover({ kind: 'bag', id: it.id });
    });
    cell.addEventListener('focus', () => inspect({ kind: 'bag', id: it.id }));
    cell.addEventListener('mouseleave', () => {
      hovered = false;
      if (document.activeElement !== cell) actions.leaveBagItem(it.id);
    });
    cell.addEventListener('blur', () => {
      if (!hovered) actions.leaveBagItem(it.id);
    });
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
}
