/** Service bar: refill and cleanse, and scrapping all junk at once. */

import { type QuickPrepSummary, scrapQuote } from '../../../sim/economy/stash';
import { h, setAttr, setText, toggleClass } from '../dom';
import type { BulkScrapPreview, StashPanelCallbacks } from './types';

const BULK_SCRAP_LABEL = 'BULK-SCRAP T1 JUNK';

function resolveBulkScrapMetrics(preview: BulkScrapPreview | null | undefined): {
  scripPreview: number;
  scrapCount: number;
  lockedCount: number;
} {
  if (!preview) {
    return { scripPreview: 0, scrapCount: 0, lockedCount: 0 };
  }
  const rawScrip =
    'scripTally' in preview && typeof preview.scripTally === 'number'
      ? preview.scripTally
      : 'scripPreview' in preview && typeof preview.scripPreview === 'number'
        ? preview.scripPreview
        : 0;
  const scripPreview = Number.isFinite(rawScrip) && rawScrip > 0 ? Math.round(rawScrip) : 0;

  const scrapCount = Array.isArray(preview.scrappedIds)
    ? preview.scrappedIds.length
    : Array.isArray(preview.scrappedItems)
      ? preview.scrappedItems.length
      : 'scrappedCount' in preview && typeof preview.scrappedCount === 'number'
        ? Math.max(0, Math.floor(preview.scrappedCount))
        : 0;

  const lockedCount = Array.isArray(preview.skippedLockedIds)
    ? preview.skippedLockedIds.length
    : 'lockedProtectedCount' in preview && typeof preview.lockedProtectedCount === 'number'
      ? Math.max(0, Math.floor(preview.lockedProtectedCount))
      : 0;

  return { scripPreview, scrapCount, lockedCount };
}

export function createServiceBar(callbacks: StashPanelCallbacks, isDisposed: () => boolean) {
  let quickPrepAffordable = false;
  let quote = '';
  let bulkScrapCount = 0;
  let bulkScrapArmed = false;

  const quickPrepDetailEl = h('span', {
    class: 'quick-prep-detail',
    'data-testid': 'quick-prep-detail',
    text: 'STIMS +0 · AILMENTS 0',
  });
  const quickPrepCostEl = h('span', {
    class: 'service-subtext',
    'data-testid': 'quick-prep-cost',
    text: 'COST: 0 SCRIP',
  });
  const quickPrepBtn = h(
    'button',
    {
      type: 'button',
      class: 'quick-prep-btn is-unaffordable',
      'data-testid': 'quick-prep-btn',
      'aria-disabled': 'true',
      'data-affordable': 'false',
    },
    h('span', { text: 'REFILL & CLEANSE' }),
    quickPrepCostEl,
  );
  quickPrepBtn.addEventListener('click', () => {
    if (isDisposed() || !quickPrepAffordable) return;
    callbacks.onQuickPrep?.();
  });

  const bulkScrapLockedEl = h('span', {
    class: 'quick-prep-detail',
    'data-testid': 'bulk-scrap-locked',
    text: '0 LOCKED PROTECTED',
  });
  const bulkScrapPreviewEl = h('span', {
    class: 'service-subtext',
    'data-testid': 'bulk-scrap-preview',
    text: '+0 SCRIP (0 ITEMS)',
  });
  const bulkScrapLabelEl = h('span', { 'data-testid': 'bulk-scrap-label', text: BULK_SCRAP_LABEL });
  const bulkScrapBtn = h(
    'button',
    {
      type: 'button',
      class: 'bulk-scrap-btn',
      'data-testid': 'bulk-scrap-btn',
    },
    bulkScrapLabelEl,
    bulkScrapPreviewEl,
  );
  // Scrapped items are gone for good, so the first press asks and the second one does it.
  function armBulkScrap(on: boolean): void {
    bulkScrapArmed = on;
    toggleClass(bulkScrapBtn, 'is-armed', on);
    setText(bulkScrapLabelEl, on ? 'PRESS AGAIN TO SCRAP' : BULK_SCRAP_LABEL);
  }
  bulkScrapBtn.addEventListener('click', () => {
    if (isDisposed() || bulkScrapCount === 0) return;
    if (!bulkScrapArmed) {
      armBulkScrap(true);
      return;
    }
    armBulkScrap(false);
    callbacks.onBulkScrap?.(quote);
  });
  bulkScrapBtn.addEventListener('blur', () => armBulkScrap(false));

  const quickPrepBar = h(
    'section',
    {
      class: 'quick-prep-bar',
      'data-testid': 'quick-prep-bar',
      role: 'group',
      'aria-label': 'Quick-Prep Services',
    },
    h(
      'div',
      { class: 'quick-prep-service' },
      h(
        'div',
        { class: 'quick-prep-meta' },
        h('span', { class: 'quick-prep-service-title', text: 'STIM & AILMENT SERVICE' }),
        quickPrepDetailEl,
      ),
      quickPrepBtn,
    ),
    h(
      'div',
      { class: 'quick-prep-service' },
      h(
        'div',
        { class: 'quick-prep-meta' },
        h('span', { class: 'quick-prep-service-title', text: 'SALVAGE COMPACTOR' }),
        bulkScrapLockedEl,
      ),
      bulkScrapBtn,
    ),
  );

  return {
    el: quickPrepBar,
    /** Forgets a first press on the scrap button. */
    disarm: () => armBulkScrap(false),
    render(quickPrep: QuickPrepSummary, bulkScrap: BulkScrapPreview | null | undefined): void {
      quickPrepAffordable = Boolean(quickPrep.canAfford);
      const totalCost = Number.isFinite(quickPrep.totalCost)
        ? Math.max(0, Math.round(quickPrep.totalCost))
        : 0;
      const stimsNeeded = Number.isFinite(quickPrep.stimsNeeded)
        ? Math.max(0, Math.floor(quickPrep.stimsNeeded))
        : 0;
      const ailmentCount = Array.isArray(quickPrep.activeAilments) ? quickPrep.activeAilments.length : 0;

      setText(
        quickPrepDetailEl,
        quickPrep.nothingToPrep
          ? 'STIMS FULL · 0 AILMENTS'
          : `STIMS +${stimsNeeded} · AILMENTS ${ailmentCount}`,
      );
      setText(quickPrepCostEl, `COST: ${totalCost} SCRIP`);
      setAttr(quickPrepBtn, 'aria-disabled', quickPrepAffordable ? 'false' : 'true');
      setAttr(quickPrepBtn, 'data-affordable', quickPrepAffordable ? 'true' : 'false');
      toggleClass(quickPrepBtn, 'is-unaffordable', !quickPrepAffordable);

      const { scripPreview, scrapCount, lockedCount } = resolveBulkScrapMetrics(bulkScrap);
      const nextQuote = scrapQuote(bulkScrap?.scrappedIds ?? [], scripPreview);
      if (scrapCount !== bulkScrapCount || nextQuote !== quote) armBulkScrap(false);
      quote = nextQuote;
      bulkScrapCount = scrapCount;
      setAttr(bulkScrapBtn, 'aria-disabled', scrapCount > 0 ? 'false' : 'true');
      setText(
        bulkScrapPreviewEl,
        `+${scripPreview} SCRIP (${scrapCount} ITEM${scrapCount === 1 ? '' : 'S'})`,
      );
      setText(bulkScrapLockedEl, `${lockedCount} LOCKED PROTECTED`);
    },
  };
}
