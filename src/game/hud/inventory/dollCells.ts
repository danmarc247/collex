/** The six equipment slots of the paperdoll. */

import './slotDetails.css';
import { ITEM_SLOTS } from '../../../sim/items';
import { clear, h } from '../dom';
import { tierPips } from '../icons';
import { itemIcon, slotIcon } from '../itemIcons';
import { tierBadge, tierCss } from '../itemview';
import type { HudState } from '../state';
import { STR } from '../strings';
import type { CellActions } from './cellActions';
import { rarityVar, shortName, socketPipsText } from './itemText';

export function renderDoll(doll: HTMLElement, s: HudState, actions: CellActions): void {
  const { ui, intents, sockets, inspect } = actions;
  clear(doll);
  for (const slot of ITEM_SLOTS) {
    const it = s.equipped[slot];
    const cell = h('button', {
      type: 'button',
      class: `cell slot slot-${slot}${it ? '' : ' cell-empty'}${it && sockets.selectedId() === it.id ? ' is-selected' : ''}`,
      'data-key': `slot:${slot}`,
      'data-slot': slot,
      'data-tier': it ? it.tier : null,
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
      // Keep the visible slot, level and abbreviation in the native button name.
      cell.append(
        h('span', { class: 'slot-details', text: `${it.name}, ${tierBadge(it).textContent ?? ''}` }),
      );
      cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
      if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
    } else {
      cell.append(slotIcon(slot, 24), h('span', { class: 'cell-name muted', text: STR.inventory.emptySlot }));
    }

    cell.addEventListener('click', () => {
      if (!it) {
        ui.sound('deny');
        return;
      }
      inspect({ kind: 'slot', id: it.id, slot });
      if (it.sockets) {
        ui.sound('tab');
        sockets.open(it.id);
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
      actions.hover(it ? { kind: 'slot', id: it.id, slot } : null);
    });
    cell.addEventListener('focus', () => inspect(it ? { kind: 'slot', id: it.id, slot } : null));
    doll.append(cell);
  }
}
