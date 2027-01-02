/** Frame of the bench: header, cost, cards, apply button, keyboard, visibility and disposal. */

import {
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  normalizeCharacterLevel,
} from '../../../../sim/systems';
import { updateActiveSlotChassisProfile } from '../../../contracts/rosterStorage';
import { outpostAt } from '../../../outpostNames';
import { bindDialogKeyboard } from '../../dialog';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, toggleClass } from '../../dom';
import { scrollByKeys } from '../../menus/keyboard';
import { detachNode, removeStyleWithLastPanel } from '../../scopedStyle';
import { type CalibrationRespecCost, computeCalibrationRespecCost } from './cost';
import { createProfileCard, updateProfileCard } from './profileCard';
import { mountScopedStyle } from './styleNode';
import { CALIBRATION_BENCH_STYLE_TESTID } from './styles';
import type { CalibrationBenchPanel, CalibrationBenchPanelOptions, CalibrationBenchViewModel } from './types';

const GREETING =
  'Select a Chassis Profile to recalibrate K-04. Equipped gear, cargo, and unit level remain intact.';

/**
 * Creates the Calibration Bench Chassis Profile respec modal panel.
 */
export function createCalibrationBenchPanel(
  options: CalibrationBenchPanelOptions = {},
  rootArg?: HTMLElement | null,
): CalibrationBenchPanel {
  const root = options.root ?? rootArg ?? null;
  const injectedStyle = mountScopedStyle(root);

  let disposed = false;
  let visible = false;
  let hasInitializedSelection = false;
  let selectedProfileId: ChassisProfileId =
    options.initialState?.selectedProfileId ??
    options.initialState?.activeProfileId ??
    CHASSIS_PROFILE_IDS[0];
  let currentState: CalibrationBenchViewModel = options.initialState ?? {
    activeProfileId: CHASSIS_PROFILE_IDS[0],
    unitLevel: 1,
    scrip: 0,
    statusMessage: null,
  };

  const unitLevelChip = h('span', {
    class: 'cbp-chip',
    'data-testid': 'calibration-unit-level',
    text: 'UNIT LV 1',
  });
  const scripChip = h('span', {
    class: 'cbp-chip is-scrip',
    'data-testid': 'calibration-scrip',
    text: 'SCRIP: 0',
  });
  const activeProfileChip = h('span', {
    class: 'cbp-chip',
    'data-testid': 'calibration-active-profile',
    text: `ACTIVE: ${CHASSIS_PROFILES[CHASSIS_PROFILE_IDS[0]].name}`,
  });

  const closeBtn = h('button', {
    type: 'button',
    class: 'cbp-close',
    'data-testid': 'calibration-close-btn',
    'aria-label': 'Close [Esc] Calibration Bench',
    text: 'CLOSE [ESC]',
  });

  const kickerEl = h('span', { class: 'cbp-kicker' });
  const header = h(
    'header',
    { class: 'cbp-header' },
    h(
      'div',
      { class: 'cbp-title-group' },
      kickerEl,
      h('h2', {
        class: 'cbp-title',
        id: 'calibration-bench-title',
        'data-testid': 'calibration-bench-title',
        text: 'CALIBRATION BENCH // CHASSIS PROFILES',
      }),
    ),
    h('div', { class: 'cbp-header-meta' }, activeProfileChip, unitLevelChip, scripChip, closeBtn),
  );

  const costBadgeEl = h('span', {
    class: 'cbp-cost-badge',
    'data-testid': 'calibration-cost-badge',
    'data-free': 'true',
    'data-cost-scrip': '0',
    text: 'FREE (<= LV 10)',
  });

  const greetingEl = h('p', { class: 'cbp-greeting', 'data-testid': 'calibration-greeting' });
  const briefingEl = h('div', { class: 'cbp-briefing' }, greetingEl, costBadgeEl);

  const profileCards = CHASSIS_PROFILE_IDS.map(createProfileCard);

  const gridEl = h(
    'div',
    {
      class: 'cbp-grid',
      role: 'group',
      'aria-label': 'Chassis Profiles',
      'data-testid': 'calibration-profile-list',
    },
    ...profileCards.map((c) => c.cardBtn),
  );

  const statusEl = h('span', {
    class: 'cbp-status',
    role: 'status',
    'data-testid': 'calibration-status',
    text: 'Select a target Chassis Profile to reconfigure.',
  });

  const applyBtn = h('button', {
    type: 'button',
    class: 'cbp-apply-btn',
    'data-testid': 'calibration-apply-btn',
    text: 'APPLY RECONFIGURATION',
  });

  const footer = h('footer', { class: 'cbp-footer' }, statusEl, applyBtn);
  const bodyEl = h('div', { class: 'cbp-body' }, briefingEl, gridEl);
  scrollByKeys(bodyEl, 'Calibration profiles');

  const el = h(
    'section',
    {
      class: 'calibration-bench-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'calibration-bench-title',
      'data-testid': 'calibration-bench-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    bodyEl,
    footer,
  );

  function computeApplyStatus(vm: CalibrationBenchViewModel): {
    cost: CalibrationRespecCost;
    sameProfile: boolean;
    affordable: boolean;
    disabled: boolean;
  } {
    const cost = computeCalibrationRespecCost(vm.unitLevel);
    const scrip = Math.max(0, Math.floor(Number.isFinite(vm.scrip) ? vm.scrip : 0));
    const sameProfile = selectedProfileId === vm.activeProfileId;
    const affordable = cost.free || scrip >= cost.scrip;
    const disabled = sameProfile || !affordable;
    return { cost, sameProfile, affordable, disabled };
  }

  function render(): void {
    if (disposed) return;

    const unitLevel = normalizeCharacterLevel(currentState.unitLevel);
    const scrip = Math.max(0, Math.floor(Number.isFinite(currentState.scrip) ? currentState.scrip : 0));
    const { cost, sameProfile, affordable, disabled } = computeApplyStatus(currentState);
    const activeDef = CHASSIS_PROFILES[currentState.activeProfileId];

    const { label, benchOperator } = outpostAt(currentState.hubDepth ?? 0);
    setText(kickerEl, `${label} // ${benchOperator.toUpperCase()}`);
    setText(greetingEl, `${benchOperator}: ${GREETING}`);
    setText(activeProfileChip, `ACTIVE: ${activeDef.name}`);
    setText(unitLevelChip, `UNIT LV ${unitLevel}`);
    setText(scripChip, `SCRIP: ${scrip}`);

    setText(costBadgeEl, cost.badgeText);
    setAttr(costBadgeEl, 'data-free', cost.free ? 'true' : 'false');
    setAttr(costBadgeEl, 'data-cost-scrip', String(cost.scrip));
    toggleClass(costBadgeEl, 'is-paid', !cost.free && affordable);
    toggleClass(costBadgeEl, 'is-insufficient', !cost.free && !affordable);

    for (const card of profileCards) {
      updateProfileCard(card, unitLevel, currentState.activeProfileId, selectedProfileId);
    }

    applyBtn.disabled = disabled;
    setAttr(applyBtn, 'disabled', disabled ? '' : null);
    setAttr(applyBtn, 'aria-disabled', disabled ? 'true' : 'false');
    toggleClass(applyBtn, 'is-disabled', disabled);

    if (currentState.statusMessage) {
      setText(statusEl, currentState.statusMessage);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', true);
    } else if (!affordable) {
      setText(statusEl, `INSUFFICIENT SCRIP: NEED ${cost.scrip} SCRIP (HAVE ${scrip}).`);
      toggleClass(statusEl, 'is-error', true);
      toggleClass(statusEl, 'is-ok', false);
    } else if (sameProfile) {
      setText(statusEl, `${activeDef.name.toUpperCase()} IS ALREADY ACTIVE. PICK ANOTHER PROFILE.`);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', false);
    } else {
      const targetName = CHASSIS_PROFILES[selectedProfileId].name.toUpperCase();
      setText(statusEl, `READY TO RECONFIGURE TO ${targetName} (${cost.badgeText}).`);
      toggleClass(statusEl, 'is-error', false);
      toggleClass(statusEl, 'is-ok', true);
    }
  }

  const cardClickHandlers = profileCards.map((card) => {
    const handler = () => {
      if (disposed) return;
      selectedProfileId = card.profileId;
      currentState = { ...currentState, statusMessage: null };
      options.onSelectProfile?.(card.profileId);
      render();
    };
    card.cardBtn.addEventListener?.('click', handler);
    return { btn: card.cardBtn, handler };
  });

  const onApplyClick = (): void => {
    if (disposed) return;
    const { cost, disabled } = computeApplyStatus(currentState);
    if (disabled) return;

    const previousProfileId = currentState.activeProfileId;
    const nextProfileId = selectedProfileId;
    const unitLevel = cost.unitLevel;
    const currentScrip = Math.max(
      0,
      Math.floor(Number.isFinite(currentState.scrip) ? currentState.scrip : 0),
    );
    const nextScrip = Math.max(0, currentScrip - cost.scrip);

    updateActiveSlotChassisProfile(nextProfileId, options.storage);

    currentState = {
      ...currentState,
      activeProfileId: nextProfileId,
      selectedProfileId: nextProfileId,
      scrip: nextScrip,
      statusMessage: `RECONFIGURED TO ${CHASSIS_PROFILES[nextProfileId].name.toUpperCase()}.`,
    };
    render();

    options.onApplyReconfiguration?.({
      previousProfileId,
      nextProfileId,
      unitLevel,
      scripCost: cost.scrip,
      free: cost.free,
    });
  };

  const onCloseClick = (): void => {
    if (disposed) return;
    options.onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || !visible || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    options.onClose?.();
  };

  applyBtn.addEventListener?.('click', onApplyClick);
  closeBtn.addEventListener?.('click', onCloseClick);
  el.addEventListener?.('keydown', onKeyDown);
  const unbindKeyboard = bindDialogKeyboard(el);

  if (root) root.append(el);

  function update(viewModel: CalibrationBenchViewModel): void {
    if (disposed) return;
    if (viewModel.selectedProfileId && CHASSIS_PROFILE_IDS.includes(viewModel.selectedProfileId)) {
      selectedProfileId = viewModel.selectedProfileId;
      hasInitializedSelection = true;
    } else if (!hasInitializedSelection) {
      selectedProfileId = viewModel.activeProfileId;
      hasInitializedSelection = true;
    }
    currentState = { ...viewModel, hubDepth: viewModel.hubDepth ?? currentState.hubDepth };
    render();
  }

  function setVisible(on: boolean): void {
    if (disposed) return;
    visible = Boolean(on);
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
    if (visible && typeof el.focus === 'function' && typeof closeBtn.focus === 'function') {
      focusFirst(el);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const entry of cardClickHandlers) {
      entry.btn.removeEventListener?.('click', entry.handler);
    }
    applyBtn.removeEventListener?.('click', onApplyClick);
    closeBtn.removeEventListener?.('click', onCloseClick);
    el.removeEventListener?.('keydown', onKeyDown);
    unbindKeyboard();
    detachNode(el);

    removeStyleWithLastPanel(CALIBRATION_BENCH_STYLE_TESTID, '.calibration-bench-panel', injectedStyle, root);
  }

  render();
  setVisible(Boolean(options.visible));

  return {
    el,
    update,
    setVisible,
    isVisible: () => visible,
    getSelectedProfileId: () => selectedProfileId,
    dispose,
  };
}
