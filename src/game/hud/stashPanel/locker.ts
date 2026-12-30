/** The stash locker: three tabs over one grid of forty slots. */

import { STASH_SLOTS_PER_TAB, STASH_TABS, type StashItem } from '../../../sim/economy';
import { h, setAttr, setText, toggleClass } from '../dom';
import { spotOf, switchTab } from '../menuMotion';
import { createSlot, describeItem, focusedSlot, refocusSlot, renderSlot } from './slots';
import type { StashData, StashPanelCallbacks } from './types';

function clampTab(tab: number): number {
  if (!Number.isInteger(tab) || tab < 0) return 0;
  if (tab >= STASH_TABS) return STASH_TABS - 1;
  return tab;
}

/** `onTab` runs after the player changed the tab and the grid shows it. */
export function createLocker(
  callbacks: StashPanelCallbacks,
  isDisposed: () => boolean,
  onTab: (tab: number) => void,
) {
  let activeTab = 0;
  let stash: StashData | null = null;
  const currentTabItems: (StashItem | null)[] = Array.from({ length: STASH_SLOTS_PER_TAB }, () => null);

  const tabButtons: HTMLButtonElement[] = [];
  for (let i = 0; i < STASH_TABS; i++) {
    const tabBtn = h('button', {
      type: 'button',
      id: `stash-tabbtn-${i}`,
      class: 'stash-tab-btn',
      role: 'tab',
      'aria-selected': i === 0 ? 'true' : 'false',
      'aria-controls': 'stash-grid',
      'data-tab': String(i),
      'data-testid': `stash-tab-${i}`,
      text: `TAB ${i + 1}`,
    });
    tabBtn.addEventListener('click', () => {
      if (isDisposed()) return;
      selectTab(i);
    });
    tabBtn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const next = (i + delta + STASH_TABS) % STASH_TABS;
      selectTab(next);
      if (typeof tabButtons[next]?.focus === 'function') {
        tabButtons[next].focus({ preventScroll: true });
      }
    });
    tabButtons.push(tabBtn);
  }

  const tablistEl = h(
    'div',
    {
      class: 'stash-tabs',
      role: 'tablist',
      'aria-label': 'Stash Locker Tabs',
      'data-testid': 'stash-tabs',
    },
    ...tabButtons,
  );

  const occupancyMetaEl = h('span', {
    class: 'stash-section-meta',
    'data-testid': 'stash-occupancy',
    text: `0 / ${STASH_SLOTS_PER_TAB} SLOTS`,
  });

  const slotRefs = Array.from({ length: STASH_SLOTS_PER_TAB }, (_, i) =>
    createSlot('stash', i, () => {
      if (isDisposed() || !currentTabItems[i]) return;
      callbacks.onWithdraw?.(activeTab, i);
    }),
  );

  const gridEl = h(
    'div',
    {
      id: 'stash-grid',
      class: 'stash-grid',
      role: 'tabpanel',
      'aria-labelledby': 'stash-tabbtn-0',
      'data-testid': 'stash-grid',
    },
    ...slotRefs.map((s) => s.btn),
  );

  const stashSection = h(
    'section',
    { class: 'stash-section', 'aria-label': 'Persistent Stash Locker' },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'PERSISTENT STASH LOCKER' }),
      occupancyMetaEl,
    ),
    tablistEl,
    gridEl,
  );

  function selectTab(tab: number): void {
    const from = tab === activeTab ? null : spotOf(tabButtons[activeTab]);
    activeTab = tab;
    syncTabButtons();
    renderStashGrid();
    switchTab(from, tabButtons[tab], gridEl);
    onTab(tab);
  }

  function syncTabButtons(): void {
    setAttr(gridEl, 'aria-labelledby', `stash-tabbtn-${activeTab}`);
    for (let i = 0; i < tabButtons.length; i++) {
      const btn = tabButtons[i];
      if (!btn) continue;
      const isSelected = i === activeTab;
      toggleClass(btn, 'is-active', isSelected);
      setAttr(btn, 'aria-selected', isSelected ? 'true' : 'false');
      setAttr(btn, 'data-active', isSelected ? 'true' : 'false');
    }
  }

  function renderStashGrid(): void {
    const slots = stash?.tabs[activeTab] ?? [];
    const focused = focusedSlot(slotRefs);
    let occupiedCount = 0;
    slotRefs.forEach((refs, i) => {
      const item = slots[i] ?? null;
      currentTabItems[i] = item;
      if (item) occupiedCount++;
      renderSlot(
        refs,
        item,
        item
          ? `Withdraw ${describeItem(item)} from Tab ${activeTab + 1} Slot ${i + 1}`
          : `Tab ${activeTab + 1} slot ${i + 1}: Empty`,
      );
    });
    refocusSlot(slotRefs, focused);
    setText(occupancyMetaEl, `${occupiedCount} / ${STASH_SLOTS_PER_TAB} SLOTS`);
  }

  syncTabButtons();
  return {
    el: stashSection,
    activeTab: () => activeTab,
    render(next: StashData): void {
      stash = next;
      activeTab = clampTab(next.activeTab);
      syncTabButtons();
      renderStashGrid();
    },
  };
}
