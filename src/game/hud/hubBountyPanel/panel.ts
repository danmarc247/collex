/** The dispatch and bounty board as a modal dialog: frame, focus, visibility and which boards show. */

import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../../sim/content/contracts';
import {
  buildSector1ThreatDossier,
  type HubBountiesState,
  type Sector1DeploymentOption,
  type Sector1ThreatDossier,
} from '../../../sim/systems/hubBounties';
import { outpostAt } from '../../outpostNames';
import { focusFirst, h, setAttr, setHidden, setStyle, setText, trapTab } from '../dom';
import { createBountiesSection } from './bounties';
import {
  captureFocusKey,
  detachNode,
  maybeAnimateReveal,
  maybeCancelReveal,
  mountScopedStyle,
  restoreFocusKey,
  safeFocus,
} from './domGuards';
import { createSector1DossierSection } from './sector1Dossier';
import { createSector2Sections } from './sector2';
import { HUB_BOUNTY_PANEL_STYLE_TESTID } from './styles';
import type { HubBountyPanel, HubBountyPanelCallbacks } from './types';

/** Line under the title: which outpost, which shift and which seed. */
function shiftMetaText(
  hubDepth: number,
  state: HubBountiesState | null | undefined,
  resolvedDossier: Sector1ThreatDossier | null,
  outpost2: Outpost2ServiceHudStateContract | null | undefined,
): string {
  const { label, title } = outpostAt(hubDepth);
  if (hubDepth === 1) {
    return outpost2
      ? `${label} // RESTOCK T${outpost2.restockTier} // STANDING T${outpost2.standingTier}`
      : title;
  }
  const shift = state ?? resolvedDossier;
  return shift
    ? `${label} // SHIFT #${shift.runCount} // SEED ${shift.seed}`
    : `${label} // DISPATCH OFFLINE`;
}

/**
 * Creates the Sector 01 Dispatch & Bounty Board accessible modal panel.
 */
export function createHubBountyPanel(
  callbacks: HubBountyPanelCallbacks = {},
  root?: HTMLElement | null,
): HubBountyPanel {
  const injectedStyle = mountScopedStyle(root);

  const titleEl = h('h2', {
    id: 'hub-bounty-panel-title',
    class: 'hub-bounty-title',
    'data-testid': 'hub-bounty-title',
    text: 'SECTOR 01 // DISPATCH & BOUNTY BOARD',
  });
  const shiftMetaEl = h('div', {
    class: 'hub-bounty-shift-meta',
    'data-testid': 'hub-bounty-shift-meta',
    text: `${outpostAt(0).label} // SHIFT #0`,
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'hub-bounty-close',
    'data-testid': 'hub-bounty-close',
    'data-focus-key': 'close',
    'aria-label': 'Close dispatch and bounty board',
    text: 'CLOSE [ESC]',
  });

  const noticeEl = h('p', {
    class: 'hub-bounty-notice',
    'data-testid': 'hub-bounty-notice',
    role: 'status',
    hidden: true,
  });
  setHidden(noticeEl, true);

  const headerEl = h(
    'header',
    { class: 'hub-bounty-header' },
    h('div', { class: 'hub-bounty-title-wrap' }, titleEl, shiftMetaEl),
    closeBtn,
  );

  let disposed = false;
  let visible = false;
  let returnFocusEl: HTMLElement | null = null;

  const emitClose = () => {
    if (disposed) return;
    callbacks.onClose?.();
  };
  const emitClaim = (bountyId: string) => {
    if (disposed) return;
    callbacks.onClaim?.(bountyId);
  };
  const emitDeploySector2Zone = (zoneId: Sector2ZoneIdContract) => {
    if (disposed) return;
    callbacks.onDeploySector2Zone?.(zoneId);
  };

  const bounties = createBountiesSection(emitClaim);
  const dossier1 = createSector1DossierSection();
  const sector2 = createSector2Sections(emitDeploySector2Zone);

  const bodyEl = h(
    'div',
    { class: 'hub-bounty-body' },
    h('div', { class: 'hub-bounty-col' }, bounties.el, sector2.dispatchEl),
    h('div', { class: 'hub-bounty-col' }, dossier1.el, sector2.dossierEl),
  );

  const el = h(
    'section',
    {
      class: 'hub-bounty-panel',
      'data-testid': 'hub-bounty-panel',
      'data-visible': 'false',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'hub-bounty-panel-title',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    headerEl,
    noticeEl,
    bodyEl,
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  closeBtn.addEventListener('click', emitClose);
  el.addEventListener('keydown', (e: KeyboardEvent) => {
    if (disposed || !visible) return;
    if (e.key === 'Escape') {
      e.preventDefault?.();
      emitClose();
      return;
    }
    if (e.key === 'Tab' && typeof (el as { closest?: unknown }).closest === 'function') {
      trapTab(el, e);
    }
  });

  function setVisible(on: boolean): void {
    if (disposed) return;
    const next = Boolean(on);
    if (next === visible) return;
    visible = next;

    setHidden(el, !next);
    setAttr(el, 'data-visible', next ? 'true' : 'false');
    setAttr(el, 'aria-hidden', next ? 'false' : 'true');
    setStyle(el, 'display', next ? 'flex' : 'none');

    if (next) {
      if (typeof document !== 'undefined') {
        const active = document.activeElement;
        returnFocusEl =
          active && typeof (active as HTMLElement).focus === 'function' && active !== document.body
            ? (active as HTMLElement)
            : null;
      }
      maybeAnimateReveal(el);
      if (typeof (closeBtn as { closest?: unknown }).closest === 'function') {
        focusFirst(el);
      } else {
        safeFocus(closeBtn);
      }
    } else {
      maybeCancelReveal(el);
      if (returnFocusEl && returnFocusEl.isConnected !== false) {
        safeFocus(returnFocusEl);
      }
      returnFocusEl = null;
    }
  }

  function setNotice(text: string | null): void {
    if (disposed) return;
    setText(noticeEl, text ?? '');
    setHidden(noticeEl, !text);
  }

  function update(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    _wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth = 0,
  ): void {
    if (disposed) return;

    const focusKey = captureFocusKey(el);
    const isOutpost2 = hubDepth === 1;
    setAttr(el, 'data-hub-depth', String(hubDepth));
    setText(
      titleEl,
      isOutpost2 ? 'SECTOR 02 // FOUNDRY DISPATCH BOARD' : 'SECTOR 01 // DISPATCH & BOUNTY BOARD',
    );
    setHidden(bounties.el, isOutpost2);
    setHidden(dossier1.el, isOutpost2);

    const showS2 = isOutpost2 || Boolean(outpost2);
    sector2.setShown(showS2);
    if (showS2) sector2.update(outpost2);

    const resolvedDossier = dossier !== undefined ? dossier : state ? buildSector1ThreatDossier(state) : null;
    setText(shiftMetaEl, shiftMetaText(hubDepth, state, resolvedDossier, outpost2));
    bounties.update(state);
    dossier1.update(resolvedDossier);

    restoreFocusKey(el, focusKey);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    visible = false;
    maybeCancelReveal(el);
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.hub-bounty-panel').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  return { el, update, setNotice, setVisible, dispose };
}
