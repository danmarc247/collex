/** The six equipment slots of the paperdoll. */

import './slotDetails.css';
import { ITEM_SLOTS } from '../../../sim/items';
import { clear, h } from '../dom';
import { tierPips } from '../icons';
import { slotIcon } from '../itemIcons';
import { tierCss, tierName } from '../itemview';
import { tierVar } from '../rarity';
import type { HudState } from '../state';
import { STR } from '../strings';
import { refuse } from '../ui';
import type { CellActions } from './cellActions';
import { shortName, socketPipsText } from './itemText';
import { itemPortrait } from './portrait';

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
      cell.style.setProperty('--rarity-color', tierVar(it.tier));
      const mainRow = h(
        'div',
        { class: 'ucs-slot-main' },
        itemPortrait(it, 24),
        h('span', { class: 'cell-name', text: shortName(it.name) }),
      );
      if (it.sockets) {
        mainRow.append(
          h('span', {
            class: 'ucs-slot-pips',
            'aria-hidden': 'true',
            'data-testid': `slot-socket-pips-${slot}`,
            text: socketPipsText(it),
          }),
        );
      }
      cell.append(mainRow);
      const socketsText = it.sockets
        ? `, Lens: ${it.sockets.lens?.name ?? 'empty'}, Cue: ${it.sockets.cue?.name ?? 'empty'}`
        : '';
      cell.append(h('span', { class: 'slot-details', text: `${it.name}, ${tierName(it)}${socketsText}` }));
      cell.append(h('span', { class: 'cell-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }));
      if (it.calibration > 0) cell.append(h('span', { class: 'cell-cal', text: `+${it.calibration}` }));
    } else {
      cell.append(slotIcon(slot, 24), h('span', { class: 'cell-name muted', text: STR.inventory.emptySlot }));
    }

    cell.addEventListener('click', () => {
      if (!it) {
        refuse(cell, ui.sound);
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
