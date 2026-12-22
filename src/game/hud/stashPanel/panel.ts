/** The stash panel as a modal dialog: header, status line, sections, focus and visibility. */

import { outpostAt } from '../../outpostNames';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, trapTab } from '../dom';
import { createBagSection } from './bag';
import { createLoadoutSection } from './loadouts';
import { createLocker } from './locker';
import { createServiceBar } from './services';
import { detachNode, mountScopedStyle } from './styleNode';
import { STASH_PANEL_STYLE_TESTID } from './styles';
import type { StashPanel, StashPanelCallbacks, StashPanelViewModel } from './types';

const kickerText = (hubDepth: number): string => `${outpostAt(hubDepth).label} // SUPPLY & RIG SERVICES`;

/**
 * Creates the Stash Locker, Loadout Presets & Quick-Prep modal panel.
 */
export function createStashPanel(callbacks: StashPanelCallbacks = {}, root?: HTMLElement | null): StashPanel {
  const injectedStyle = mountScopedStyle(root);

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
    h('div', { class: 'stash-body' }, locker.el, h('div', { class: 'stash-side' }, bag.el, loadouts.el)),
    services.el,
  );

  setHidden(el, true);
  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  el.addEventListener('keydown', (e) => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      callbacks.onClose?.();
      return;
    }
    if (typeof el.querySelectorAll === 'function' && typeof el.closest === 'function') {
      trapTab(el, e);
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

  function update(viewModel: StashPanelViewModel): void {
    if (disposed) return;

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
    bag.render(viewModel.bag ?? [], locker.activeTab());
    loadouts.render(viewModel.presets);
    services.render(viewModel.quickPrep, viewModel.bulkScrap);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    visible = false;
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.stash-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${STASH_PANEL_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${STASH_PANEL_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  return {
    el,
    update,
    setVisible,
    isVisible: () => visible,
    dispose,
  };
}
