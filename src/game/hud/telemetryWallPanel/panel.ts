/** Frame of the wall: header, close button, keyboard, visibility and which sections show in which hub. */

import type { Outpost2ServiceHudStateContract } from '../../../sim/content/contracts';
import type { DebriefBeaconsSnapshot, HubTelemetryWall } from '../../../sim/npc/hubProgression';
import { outpostAt } from '../../outpostNames';
import { bindDialogKeyboard } from '../dialog';
import { focusFirst, h, setAttr, setHidden, setStyle, setText } from '../dom';
import { scrollByKeys } from '../menus/keyboard';
import { createDebriefs } from './debriefs';
import { resolveClearedZoneSet } from './record';
import { createSector1Record } from './sector1Record';
import { createSector1Zones } from './sector1Zones';
import { createSector2 } from './sector2';
import { detachNode, mountScopedStyle, removeStyleWithLastPanel } from './styleNode';
import type { TelemetryWallPanel, TelemetryWallPanelOptions } from './types';

/**
 * Creates the read-only Outpost-04 Telemetry & Trophy Wall modal panel.
 * Callers pass `{ onClose }` and drive updates via `update(wall, debriefs)` and `setVisible(on)`.
 */
export function createTelemetryWallPanel(options?: TelemetryWallPanelOptions): TelemetryWallPanel {
  const onClose = options?.onClose;
  const root = options?.root ?? null;
  const injectedStyle = mountScopedStyle(root);

  const titleEl = h('h2', {
    class: 'twp-title',
    id: 'telemetry-wall-title',
    'data-testid': 'telemetry-wall-title',
    text: 'TELEMETRY & TROPHY WALL',
  });

  const closeBtn = h('button', {
    type: 'button',
    class: 'twp-close',
    'data-testid': 'telemetry-wall-close',
    'aria-label': 'Close telemetry and trophy wall',
    text: 'CLOSE [ESC]',
  });

  const kickerEl = h('div', { class: 'twp-kicker', text: `${outpostAt(0).label} // SECTOR 01 TELEMETRY` });

  const header = h(
    'header',
    { class: 'twp-header' },
    h('div', { class: 'twp-title-group' }, kickerEl, titleEl),
    h('div', { class: 'twp-actions' }, h('span', { class: 'twp-mode-tag', text: 'READ-ONLY' }), closeBtn),
  );

  const zones = createSector1Zones();
  const record = createSector1Record();
  const debriefStatus = createDebriefs();
  const sector2 = createSector2();

  const bodyEl = h('div', { class: 'twp-body' }, zones.el, record.el, debriefStatus.el, sector2.el);
  scrollByKeys(bodyEl, 'Telemetry and trophy wall');

  const el = h(
    'section',
    {
      class: 'telemetry-wall-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'telemetry-wall-title',
      'data-testid': 'telemetry-wall-panel',
      'data-visible': 'false',
      'aria-hidden': 'true',
      tabindex: -1,
      hidden: true,
    },
    header,
    bodyEl,
  );

  let disposed = false;
  let visible = false;

  const emitClose = (): void => {
    if (disposed) return;
    onClose?.();
  };

  const onCloseClick = (): void => {
    emitClose();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || !visible || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    emitClose();
  };

  closeBtn.addEventListener?.('click', onCloseClick);
  el.addEventListener?.('keydown', onKeyDown);
  const unbindKeyboard = bindDialogKeyboard(el);

  if (root) root.append(el);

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

  function update(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth = 0,
  ): void {
    if (disposed) return;

    const isOutpost2 = hubDepth === 1;
    setAttr(el, 'data-hub-depth', String(hubDepth));
    setText(kickerEl, `${outpostAt(hubDepth).label} // SECTOR ${isOutpost2 ? '02' : '01'} TELEMETRY`);
    setText(titleEl, isOutpost2 ? 'FOUNDRY TELEMETRY & CLEARANCE WALL' : 'TELEMETRY & TROPHY WALL');
    setHidden(zones.el, isOutpost2);
    setHidden(record.el, isOutpost2);
    setHidden(debriefStatus.el, isOutpost2);

    const showSector2 = isOutpost2 || Boolean(outpost2);
    setHidden(sector2.el, !showSector2);
    if (showSector2) sector2.update(outpost2);

    const clearedSet = resolveClearedZoneSet(wall);
    const clearedCount = clearedSet.size;
    setAttr(el, 'data-wings-cleared', String(clearedCount));
    setAttr(el, 'data-zones-cleared', String(clearedCount));
    zones.update(clearedSet);
    record.update(wall, clearedSet);
    debriefStatus.update(debriefs);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    closeBtn.removeEventListener?.('click', onCloseClick);
    el.removeEventListener?.('keydown', onKeyDown);
    unbindKeyboard();
    detachNode(el);
    removeStyleWithLastPanel(injectedStyle, root);
  }

  setVisible(Boolean(options?.visible));

  return { el, update, setVisible, dispose };
}
