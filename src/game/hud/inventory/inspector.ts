/** Comparison box: the chosen item beside the one worn in its slot, stat changes and actions. */

import { ITEM_SLOTS, type Item, type ItemSlot } from '../../../sim/items';
import { describeItem } from '../../../sim/items/index';
import { keepFocus } from '../dialog';
import { clear, h } from '../dom';
import { actionBar, itemActionButtons } from '../itemActions';
import { equipmentSig, itemSig, tierBadge } from '../itemview';
import { beginChange } from '../menuMotion';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import type { Inspected } from './cellActions';
import type { ItemComparison } from './comparison';
import { renderComparison } from './comparisonView';
import { itemLines } from './itemLines';
import { itemPortrait } from './portrait';

function renderItemPane(tag: string, item: Item, training?: number): HTMLElement {
  const d = describeItem(item);
  const pane = h(
    'div',
    { class: 'ucs-compare-pane', 'data-item-id': item.id },
    h('span', { class: 'ucs-compare-pane-tag', text: tag }),
    h(
      'div',
      { class: 'tt-head' },
      itemPortrait(item, 32),
      h('div', { class: 'tt-title', text: `${d.title} · ILV ${item.level}` }),
    ),
    tierBadge(item),
  );
  pane.append(itemLines(item, training));
  if (d.flavor) pane.append(h('p', { class: 'tt-flavor', text: d.flavor }));
  return pane;
}

/** With another item the values count, its card cross-fades and what is the same stands still. */
const CHANGES = {
  values: { box: '.ucs-cmp-value', name: 'data-cmp-value', text: '.ucs-cmp-after' },
  cards: {
    box: '.ucs-compare-pane',
    name: (card: HTMLElement) => card.querySelector('.ucs-compare-pane-tag')?.textContent ?? '',
  },
  rows: 'data-delta-stat',
};

interface InspectorOptions {
  readonly ui: Ui;
  readonly intents: HudIntents;
  getState(): HudState | null;
  compare(state: HudState, item: Item): ItemComparison | null;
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
      if (item.sockets && (s.training ?? 30) >= 24) {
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
      if (s.training === 0) return buttons;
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
      s.training,
      item ? `${itemSig(item)}.${item.locked ? 'L' : 'U'}.${item.junk ? 'J' : 'N'}` : 'none',
      // The comparison weighs the whole build, not only the slot.
      equipmentSig(s.equipped),
      `${s.character?.level ?? 1}.${s.character?.chassisProfileId ?? ''}.${s.character?.sovereignCatalysts ?? ''}`,
      equippedSlot ? 'eq' : 'bag',
      s.openStation ?? 'none',
      s.openStation === 'proptable' ? s.currencies.tape : s.currencies.scrip,
    ].join('|');
    if (keyOf === inspectedSig) return;
    inspectedSig = keyOf;

    const restore = keepFocus(inspector);
    const moved = beginChange(inspector, CHANGES);
    clear(inspector);
    if (!item) {
      inspector.append(h('p', { class: 'muted', text: STR.inventory.inspectHint }));
      return;
    }

    const compareGrid = h(
      'div',
      { class: `ucs-compare-grid${against && against.id !== item.id ? '' : ' is-single'}` },
      renderItemPane(equippedSlot ? 'EQUIPPED' : 'SELECTED', item, s.training),
    );
    if (against && against.id !== item.id) {
      compareGrid.append(renderItemPane('CURRENTLY EQUIPPED', against, s.training));
    }
    inspector.append(compareGrid);

    const comparison = equippedSlot ? null : options.compare(s, item);
    if (comparison) inspector.append(renderComparison(comparison));
    inspector.append(actionBar(actionButtons(item, s, equippedSlot ? (inspected?.slot ?? null) : null)));
    restore();
    moved();
  }

  return {
    render: renderInspector,
    show(target: Inspected): void {
      inspected = target;
      renderInspector();
    },
  };
}
