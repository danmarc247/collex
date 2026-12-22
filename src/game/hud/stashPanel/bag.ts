/** The player's bag beside the locker: a click stores the item in the open tab. */

import type { StashItem } from '../../../sim/economy/stash';
import { INVENTORY_CAPACITY } from '../../../sim/items';
import { RECOVERY_CAPACITY } from '../../../sim/items/types';
import { h, setHidden, setText } from '../dom';
import { createSlot, describeItem, focusedSlot, refocusSlot, renderSlot } from './slots';
import type { StashPanelCallbacks } from './types';

export function createBagSection(callbacks: StashPanelCallbacks, isDisposed: () => boolean) {
  let bag: readonly StashItem[] = [];
  const bagSlotRefs = Array.from({ length: INVENTORY_CAPACITY }, (_, i) =>
    createSlot('bag', i, () => {
      const item = bag[i];
      if (isDisposed() || !item) return;
      callbacks.onDeposit?.(item.id);
    }),
  );
  let shelf: readonly StashItem[] = [];
  const recoverySlots = Array.from({ length: RECOVERY_CAPACITY }, (_, i) =>
    createSlot('recovery', i, () => {
      const item = shelf[i];
      if (item && !isDisposed()) callbacks.onRecover?.(item.id);
    }),
  );
  const recovery = h(
    'section',
    { 'data-testid': 'recovery-shelf', 'aria-label': 'Recovery shelf' },
    h('h3', { class: 'stash-section-title', text: 'RECOVERY SHELF · TAKE FOR FREE' }),
    h('div', { class: 'stash-bag-grid' }, ...recoverySlots.map((r) => r.btn)),
  );
  setHidden(recovery, true);
  const bagMetaEl = h('span', {
    class: 'stash-section-meta',
    'data-testid': 'stash-bag-count',
    text: `0 / ${INVENTORY_CAPACITY} ITEMS`,
  });
  const bagEmptyEl = h('p', {
    class: 'stash-bag-empty',
    'data-testid': 'stash-bag-empty',
    text: 'YOUR BAG IS EMPTY.',
  });
  const bagSection = h(
    'section',
    {
      class: 'stash-section',
      'data-testid': 'stash-bag',
      'aria-label': 'Your bag, choose an item to store it',
    },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'YOUR BAG' }),
      bagMetaEl,
    ),
    recovery,
    bagEmptyEl,
    h('div', { class: 'stash-bag-grid', 'data-testid': 'stash-bag-grid' }, ...bagSlotRefs.map((r) => r.btn)),
  );

  function render(
    next: readonly StashItem[],
    activeTab: number,
    recovered: readonly StashItem[] = shelf,
  ): void {
    shelf = recovered;
    setHidden(recovery, !shelf.length);
    const previous = focusedSlot(recoverySlots);
    recoverySlots.forEach((refs, i) => {
      const item = shelf[i] ?? null;
      renderSlot(refs, item, item ? `Take ${describeItem(item)} for free` : 'Empty');
      setHidden(refs.btn, !item);
    });
    refocusSlot(recoverySlots, previous);
    bag = next;
    const focused = focusedSlot(bagSlotRefs);
    bagSlotRefs.forEach((refs, i) => {
      const item = bag[i] ?? null;
      renderSlot(refs, item, item ? `Store ${describeItem(item)} in Tab ${activeTab + 1}` : 'Empty');
      setHidden(refs.btn, !item);
    });
    refocusSlot(bagSlotRefs, focused);
    setHidden(bagEmptyEl, bag.length > 0);
    setText(bagMetaEl, `${bag.length} / ${INVENTORY_CAPACITY} ITEMS`);
  }

  return {
    el: bagSection,
    render,
    /** The labels name the tab an item would go to. */
    showTab: (activeTab: number) => render(bag, activeTab),
  };
}
