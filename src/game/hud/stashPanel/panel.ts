/** The stash panel as a modal dialog: header, status line, sections, focus and visibility. */

import { outpostAt } from '../../outpostNames';
import { bindDialogKeyboard } from '../dialog';
import { focusFirst, h, setAttr, setHidden, setStyle, setText } from '../dom';
import { scrollByKeys } from '../menus/keyboard';
import { detachNode, mountScopedStyle, removeStyleWithLastPanel } from '../scopedStyle';
import { createBagSection } from './bag';
import { createLoadoutSection } from './loadouts';
import { createLocker } from './locker';
import { createServiceBar } from './services';
import { STASH_PANEL_CSS, STASH_PANEL_STYLE_TESTID } from './styles';
import type { StashPanel, StashPanelCallbacks, StashPanelViewModel } from './types';

const kickerText = (hubDepth: number): string => `${outpostAt(hubDepth).label} // SUPPLY & RIG SERVICES`;

/**
 * Creates the Stash Locker, Loadout Presets & Quick-Prep modal panel.
 */
export function createStashPanel(callbacks: StashPanelCallbacks = {}, root?: HTMLElement | null): StashPanel {
  const injectedStyle = mountScopedStyle(STASH_PANEL_STYLE_TESTID, STASH_PANEL_CSS, root);

  let visible = false;
  let disposed = false;

  // Header
  const scripEl = h('span', {
    class: 'stash-scrip',
    'data-testid': 'stash-scrip',
    text: 'SCRIP: 0',
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'stash-close-btn',
    'data-testid': 'stash-close-btn',
    'aria-label': 'Close Stash Locker',
    text: 'CLOSE [ESC]',
  });
  closeBtn.addEventListener('click', () => {
    if (disposed) return;
    callbacks.onClose?.();
  });

  const titleEl = h('h2', {
    class: 'stash-title',
    id: 'stash-panel-title',
    'data-testid': 'stash-panel-title',
    text: 'STASH LOCKER & CALIBRATION BENCH',
  });
  const kickerEl = h('span', { class: 'stash-kicker', text: kickerText(0) });
  const header = h(
    'header',
    { class: 'stash-header' },
    h('div', { class: 'stash-title-group' }, kickerEl, titleEl),
    h('div', { class: 'stash-header-right' }, scripEl, closeBtn),
  );

  const statusLineEl = h('div', {
    class: 'stash-status-line',
    'data-testid': 'stash-status-line',
    'aria-live': 'polite',
    hidden: true,
  });
  setHidden(statusLineEl, true);

  const isDisposed = () => disposed;
  const bag = createBagSection(callbacks, isDisposed);
  const locker = createLocker(callbacks, isDisposed, (tab) => {
    bag.showTab(tab);
    callbacks.onSelectTab?.(tab);
  });
  const loadouts = createLoadoutSection(callbacks, isDisposed);
  const services = createServiceBar(callbacks, isDisposed);
  const compactorEl = services.el.children[1] as HTMLElement | undefined;

  const bodyEl = h(
    'div',
    { class: 'stash-body' },
    locker.el,
    h('div', { class: 'stash-side' }, bag.el, loadouts.el),
  );
  scrollByKeys(bodyEl, 'Stash locker contents');
  // Root Dialog Element
  const el = h(
    'section',
    {
      class: 'stash-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'stash-panel-title',
      'data-testid': 'stash-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    statusLineEl,
    bodyEl,
    services.el,
  );

  setHidden(el, true);
  setStyle(el, 'display', 'none');
  if (root) root.append(el);
  const unbindKeyboard = bindDialogKeyboard(el);

  el.addEventListener('keydown', (e) => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      callbacks.onClose?.();
    }
  });

  function setVisible(on: boolean): void {
    if (disposed) return;
    visible = Boolean(on);
    if (!visible) services.disarm();
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
    if (
      visible &&
      typeof document !== 'undefined' &&
      typeof el.querySelectorAll === 'function' &&
      typeof el.closest === 'function' &&
      typeof el.focus === 'function'
    ) {
      focusFirst(el);
    }
  }

  function update(
    viewModel: StashPanelViewModel & { readonly training?: number; readonly onboardingStage?: 0 | 1 | 2 | 3 },
  ): void {
    if (disposed) return;

    const stage = viewModel.onboardingStage ?? 3;
    setHidden(loadouts.el, viewModel.training === undefined ? stage <= 2 : viewModel.training < 22);
    setHidden(services.el, stage <= 2);
    setText(titleEl, stage <= 2 ? 'STASH LOCKER' : 'STASH LOCKER & CALIBRATION BENCH');
    if (compactorEl) setHidden(compactorEl, stage <= 1);

    const scrip =
      typeof viewModel.scrip === 'number' && Number.isFinite(viewModel.scrip)
        ? Math.max(0, Math.round(viewModel.scrip))
        : Math.max(0, Math.round(viewModel.quickPrep.currentScrip));
    setText(scripEl, `SCRIP: ${scrip}`);
    setText(kickerEl, kickerText(viewModel.hubDepth ?? 0));

    const msg = viewModel.statusMessage?.trim() ?? '';
    if (msg.length > 0) {
      setText(statusLineEl, msg);
      setHidden(statusLineEl, false);
    } else {
      setText(statusLineEl, '');
      setHidden(statusLineEl, true);
    }

    locker.render(viewModel.stash);
    bag.render(viewModel.bag ?? [], locker.activeTab(), viewModel.recovery ?? []);
    loadouts.render(viewModel.presets);
    services.render(viewModel.quickPrep, viewModel.bulkScrap);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    visible = false;
    unbindKeyboard();
    detachNode(el);
    removeStyleWithLastPanel(STASH_PANEL_STYLE_TESTID, '.stash-panel', injectedStyle, root);
  }

  return {
    el,
    update,
    setVisible,
    isVisible: () => visible,
    dispose,
  };
}
