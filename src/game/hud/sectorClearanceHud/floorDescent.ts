/** Floor row of the gauge: which floor, open descent and extraction gates, and a status line. */

import { h, setAttr, setHidden, setText, toggleClass } from '../dom';
import { sanitizeCount } from './numbers';
import type { FloorDescentHudState } from './types';

const DESCENT_GATE_OPEN_TEXT = 'DESCENT GATE OPEN — NO BACKTRACK';
const EXTRACTION_GATE_UNLOCKED_TEXT = 'EXTRACTION GATE UNLOCKED';

/** What a status line says that repeats an open-gate pill. */
const REPEATS_PILL = /GATE OPEN/;

/** `onShown` runs when the row appears or disappears. */
export function createFloorDescent(onShown: (shown: boolean) => void) {
  const floorBadgeEl = h('span', {
    class: 'sc-floor-badge',
    'data-testid': 'sector-clearance-floor-badge',
    text: 'FLOOR 1/1',
  });
  const descentPillEl = h('span', {
    class: 'sc-descent-pill',
    'data-testid': 'sector-clearance-descent-pill',
    hidden: true,
    text: DESCENT_GATE_OPEN_TEXT,
  });
  const extractionPillEl = h('span', {
    class: 'sc-extraction-pill',
    'data-testid': 'sector-clearance-extraction-pill',
    hidden: true,
    text: EXTRACTION_GATE_UNLOCKED_TEXT,
  });
  const floorBannerEl = h('span', {
    class: 'sc-floor-banner',
    'data-testid': 'sector-clearance-floor-banner',
    hidden: true,
    text: '',
  });
  const floorDescentEl = h(
    'div',
    {
      class: 'sc-floor-descent',
      'data-testid': 'sector-clearance-floor-descent',
      hidden: true,
    },
    h('div', { class: 'sc-floor-row' }, floorBadgeEl, descentPillEl, extractionPillEl),
    floorBannerEl,
  );

  let lastFloorMemo: {
    visible: boolean;
    floorText: string;
    isFinalFloor: boolean;
    descentPillVisible: boolean;
    extractionPillVisible: boolean;
    bannerText: string;
    currentFloorAttr: string;
    totalFloorsAttr: string;
    sealedFloorsAttr: string;
    finalFloorAttr: string;
    descentOpenAttr: string;
    extractionOpenAttr: string;
  } = {
    visible: false,
    floorText: 'FLOOR 1/1',
    isFinalFloor: false,
    descentPillVisible: false,
    extractionPillVisible: false,
    bannerText: '',
    currentFloorAttr: '',
    totalFloorsAttr: '',
    sealedFloorsAttr: '',
    finalFloorAttr: '',
    descentOpenAttr: '',
    extractionOpenAttr: '',
  };

  function applyFloorDescent(fd: FloorDescentHudState | undefined, forceHide: boolean): void {
    if (!fd || forceHide) {
      if (!lastFloorMemo.visible) return;
      setHidden(floorDescentEl, true);
      setHidden(descentPillEl, true);
      setHidden(extractionPillEl, true);
      setHidden(floorBannerEl, true);
      toggleClass(floorDescentEl, 'is-final-floor', false);
      onShown(false);
      lastFloorMemo = {
        ...lastFloorMemo,
        visible: false,
        isFinalFloor: false,
        descentPillVisible: false,
        extractionPillVisible: false,
      };
      return;
    }

    const totalFloors = Math.max(1, sanitizeCount(fd.totalFloors));
    const currentFloor = Math.max(1, Math.min(totalFloors, sanitizeCount(fd.currentFloor)));
    const sealedFloorsCount = sanitizeCount(fd.sealedFloorsCount);
    const isFinalFloor = Boolean(fd.isFinalFloor);
    const descentGateOpen = Boolean(fd.descentGateOpen);
    const extractionGateOpen = Boolean(fd.extractionGateOpen);
    const descentPillVisible = descentGateOpen && !isFinalFloor;
    const extractionPillVisible = extractionGateOpen;
    const floorText = isFinalFloor
      ? `FINAL FLOOR ${currentFloor}/${totalFloors} — BOSS DECK`
      : `FLOOR ${currentFloor}/${totalFloors}`;
    const status = typeof fd.statusBanner === 'string' ? fd.statusBanner.trim() : '';
    const pillVisible = descentPillVisible || extractionPillVisible;
    const bannerText = pillVisible && REPEATS_PILL.test(status) ? '' : status;
    const currentFloorAttr = String(currentFloor);
    const totalFloorsAttr = String(totalFloors);
    const sealedFloorsAttr = String(sealedFloorsCount);
    const finalFloorAttr = isFinalFloor ? 'true' : 'false';
    const descentOpenAttr = descentGateOpen ? 'true' : 'false';
    const extractionOpenAttr = extractionGateOpen ? 'true' : 'false';

    if (!lastFloorMemo.visible) {
      setHidden(floorDescentEl, false);
      onShown(true);
    }
    if (lastFloorMemo.floorText !== floorText) {
      setText(floorBadgeEl, floorText);
    }
    if (lastFloorMemo.isFinalFloor !== isFinalFloor) {
      toggleClass(floorDescentEl, 'is-final-floor', isFinalFloor);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.descentPillVisible !== descentPillVisible) {
      setHidden(descentPillEl, !descentPillVisible);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.extractionPillVisible !== extractionPillVisible) {
      setHidden(extractionPillEl, !extractionPillVisible);
    }
    if (!lastFloorMemo.visible || lastFloorMemo.bannerText !== bannerText) {
      setHidden(floorBannerEl, bannerText.length === 0);
      setText(floorBannerEl, bannerText);
    }
    if (lastFloorMemo.currentFloorAttr !== currentFloorAttr) {
      setAttr(floorDescentEl, 'data-floor', currentFloorAttr);
    }
    if (lastFloorMemo.totalFloorsAttr !== totalFloorsAttr) {
      setAttr(floorDescentEl, 'data-total-floors', totalFloorsAttr);
    }
    if (lastFloorMemo.sealedFloorsAttr !== sealedFloorsAttr) {
      setAttr(floorDescentEl, 'data-sealed-floors', sealedFloorsAttr);
    }
    if (lastFloorMemo.finalFloorAttr !== finalFloorAttr) {
      setAttr(floorDescentEl, 'data-final-floor', finalFloorAttr);
    }
    if (lastFloorMemo.descentOpenAttr !== descentOpenAttr) {
      setAttr(floorDescentEl, 'data-descent-gate-open', descentOpenAttr);
    }
    if (lastFloorMemo.extractionOpenAttr !== extractionOpenAttr) {
      setAttr(floorDescentEl, 'data-extraction-gate-open', extractionOpenAttr);
    }

    lastFloorMemo = {
      visible: true,
      floorText,
      isFinalFloor,
      descentPillVisible,
      extractionPillVisible,
      bannerText,
      currentFloorAttr,
      totalFloorsAttr,
      sealedFloorsAttr,
      finalFloorAttr,
      descentOpenAttr,
      extractionOpenAttr,
    };
  }

  return {
    el: floorDescentEl,
    apply: applyFloorDescent,
    /** Whether the row already says that a gate is open. */
    saysGateOpen: () =>
      lastFloorMemo.visible && (lastFloorMemo.descentPillVisible || lastFloorMemo.extractionPillVisible),
  };
}
