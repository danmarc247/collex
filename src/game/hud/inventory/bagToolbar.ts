/** Filter, sort and view buttons of the bag, and salvaging all junk. */

import type { Tier } from '../../../sim/items/types';
import { BAG_FILTERS, type BagFilter, type BagSort, cycleBagSort } from '../character/bagLogic';
import { h, setAttr, setHidden, setText, toggleClass } from '../dom';
import type { HudIntents, HudState } from '../state';
import type { Ui } from '../ui';
import { BAG_FILTER_LABELS } from './itemText';

export type BagToolbar = ReturnType<typeof createBagToolbar>;

/** `onChange` runs after the player changed the filter, the order or the view. */
export function createBagToolbar(
  ui: Ui,
  intents: HudIntents,
  bag: HTMLElement,
  getState: () => HudState | null,
  onChange: () => void,
) {
  let activeFilter: BagFilter = 'ALL';
  let activeSort: BagSort = 'RARITY';
  let bagViewMode: 'grid' | 'list' = 'grid';

  const filterButtons = new Map<BagFilter, HTMLButtonElement>();
  const filterRow = h('div', {
    class: 'inv-bag-filters',
    role: 'group',
    'aria-label': 'Filter cargo bay',
  });
  for (const filter of BAG_FILTERS) {
    const btn = ui.button(
      BAG_FILTER_LABELS[filter],
      () => {
        if (activeFilter === filter) return;
        activeFilter = filter;
        applyBagControlChange();
      },
      {
        key: `bag:filter:${filter}`,
        testid: `bag-filter-${filter.toLowerCase()}`,
        cls: 'btn-small inv-filter-pill',
        sound: 'tab',
      },
    );
    setAttr(btn, 'data-filter', filter);
    filterButtons.set(filter, btn);
    filterRow.append(btn);
  }

  const sortBtn = ui.button(
    `SORT: ${activeSort}`,
    () => {
      activeSort = cycleBagSort(activeSort);
      applyBagControlChange();
    },
    {
      key: 'bag:sort',
      testid: 'bag-sort',
      cls: 'btn-small inv-sort-btn',
      sound: 'tab',
    },
  );

  const viewToggleBtn = ui.button(
    'VIEW: GRID',
    () => {
      bagViewMode = bagViewMode === 'grid' ? 'list' : 'grid';
      applyBagControlChange();
    },
    {
      key: 'bag:view',
      testid: 'bag-view-toggle',
      cls: 'btn-small inv-sort-btn',
      sound: 'tab',
    },
  );

  const salvageJunkBtn = ui.button(
    'SALVAGE JUNK (0)',
    () => {
      intents.command({ type: 'salvage_junk' });
    },
    {
      key: 'bag:salvage-junk',
      testid: 'bag-salvage-junk',
      cls: 'btn-small ucs-salvage-btn',
      sound: 'click',
    },
  );

  const threshold = h(
    'select',
    {
      'aria-label': 'Highest tier to mark as junk',
      'data-testid': 'junk-tier',
      class: 'btn-small inv-sort-btn',
    },
    ...[1, 2, 3, 4, 5, 6].map((t) => h('option', { value: String(t), text: `TIER ${t}` })),
  );
  const mark = ui.button(
    'JUNK THROUGH',
    () => intents.command({ type: 'mark_junk', through: Number(threshold.value) as Tier }),
    { key: 'bag:mark', testid: 'mark-junk', cls: 'btn-small inv-sort-btn' },
  );
  const clear = ui.button('CLEAR MARKS', () => intents.command({ type: 'clear_junk' }), {
    key: 'bag:clear',
    testid: 'clear-junk',
    cls: 'btn-small inv-sort-btn',
  });
  const junkMarkRow = h('div', { class: 'ucs-bag-actions' }, mark, threshold, clear);
  const bagControls = h(
    'div',
    { class: 'ucs-bag-toolbar', role: 'toolbar', 'aria-label': 'Cargo controls' },
    filterRow,
    junkMarkRow,
    h('div', { class: 'ucs-bag-actions' }, sortBtn, viewToggleBtn, salvageJunkBtn),
  );

  function syncBagToolbar(): void {
    const state = getState();
    for (const filter of BAG_FILTERS) {
      const btn = filterButtons.get(filter);
      if (!btn) continue;
      const isSelected = filter === activeFilter;
      setAttr(btn, 'aria-pressed', String(isSelected));
      toggleClass(btn, 'is-active', isSelected);
    }
    setText(sortBtn, `SORT: ${activeSort}`);
    setAttr(sortBtn, 'data-sort', activeSort);
    setText(viewToggleBtn, `VIEW: ${bagViewMode.toUpperCase()}`);
    toggleClass(bag, 'is-list', bagViewMode === 'list');
    const hideJunkBar = (state?.onboardingStage ?? 3) === 0 && (state?.items.length ?? 0) <= 2;
    setHidden(junkMarkRow, hideJunkBar);
    setHidden(salvageJunkBtn, hideJunkBar);
    const junkCount = state ? state.items.filter((it) => it.junk === true && it.locked !== true).length : 0;
    setText(salvageJunkBtn, `SALVAGE JUNK (${junkCount})`);
    salvageJunkBtn.disabled = junkCount === 0;
    setAttr(salvageJunkBtn, 'aria-disabled', junkCount === 0 ? 'true' : 'false');
  }

  function applyBagControlChange(): void {
    syncBagToolbar();
    onChange();
  }

  return {
    el: bagControls,
    sync: syncBagToolbar,
    filter: () => activeFilter,
    sort: () => activeSort,
    viewMode: () => bagViewMode,
  };
}
