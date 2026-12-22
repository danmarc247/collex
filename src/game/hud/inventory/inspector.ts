/** Comparison box: the chosen item beside the one worn in its slot, stat changes and actions. */

import { ITEM_SLOTS, type Item, type ItemSlot } from '../../../sim/items';
import { describeItem } from '../../../sim/items/index';
import { keepFocus } from '../dialog';
import { clear, h } from '../dom';
import { actionBar, itemActionButtons } from '../itemActions';
import { itemIcon } from '../itemIcons';
import { compareStats, itemSig, tierBadge } from '../itemview';
import type { HudIntents, HudState } from '../state';
import { fmtDelta, STAT_LABELS, STR } from '../strings';
import type { Ui } from '../ui';
import type { Inspected } from './cellActions';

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

function renderDeltas(item: Item, against: Item): HTMLElement {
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
  return deltasBox;
}

interface InspectorOptions {
  readonly ui: Ui;
  readonly intents: HudIntents;
  getState(): HudState | null;
  openSockets(frameId: number): void;
}

export function createInspector(inspector: HTMLElement, options: InspectorOptions) {
  const { ui, intents } = options;
  let inspected: Inspected = null;
  let inspectedSig = '';

  /** `wornSlot` is set when the item is the equipped one. */
  function actionButtons(item: Item, s: HudState, wornSlot: ItemSlot | null): HTMLElement[] {
    const buttons: HTMLElement[] = [];
    if (wornSlot) {
      buttons.push(
        ui.button(STR.actions.unequip, () => intents.command({ type: 'unequip', slot: wornSlot }), {
          key: 'insp:unequip',
          cls: 'btn-small',
          sound: 'equip',
        }),
      );
      if (item.sockets) {
        const frameId = item.id;
        buttons.push(
          ui.button('AUGMENTATIONS', () => options.openSockets(frameId), {
            key: 'insp:sockets',
            testid: 'insp-sockets',
            cls: 'btn-small',
            sound: 'tab',
          }),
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
    buttons.push(...itemActionButtons({ ui, intents, s }, item, 'insp', wornSlot !== null));
    return buttons;
  }

  function renderInspector(): void {
    const s = options.getState();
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

    if (against && against.id !== item.id) inspector.append(renderDeltas(item, against));
    inspector.append(actionBar(actionButtons(item, s, equippedSlot ? (inspected?.slot ?? null) : null)));
    restore();
  }

  return {
    render: renderInspector,
    show(target: Inspected): void {
      inspected = target;
      renderInspector();
    },
  };
}
