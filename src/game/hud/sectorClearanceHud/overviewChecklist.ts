/** The zone checklist of Sector 01, with the gate to Outpost II. */

import { h, setAttr, setStyle, setText, toggleClass } from '../dom';
import { detachNode } from '../scopedStyle';
import { normalizeOverview } from './overviewModel';
import { applyVisible, cleanupScopedStyleIfUnused, mountClearanceStyle } from './styleNode';
import type { Sector1OverviewChecklist, Sector1OverviewSnapshot } from './types';
import { defaultZoneLabel, SECTOR_1_ZONE_IDS, type Sector1ZoneStatus } from './zones';

function badgeLabelForStatus(status: Sector1ZoneStatus): string {
  if (status === 'cleared') return 'CLEARED';
  if (status === 'in_progress') return 'IN PROGRESS';
  return 'UNCLEARED';
}

/**
 * Creates the Swiss-brutalist Sector 1 Zone Overview Checklist HUD widget and attaches it to `root`.
 * Displays `SECTOR 01: X / 3 ZONES CLEARED`, per-zone clearance badges, and Outpost II unlock gating.
 */
export function createSector1OverviewChecklist(root?: HTMLElement | null): Sector1OverviewChecklist {
  const injectedStyle = mountClearanceStyle(root);

  const summaryEl = h('span', {
    class: 's1o-summary',
    'data-testid': 'sector1-overview-summary',
    text: `SECTOR 01: 0 / ${SECTOR_1_ZONE_IDS.length} ZONES CLEARED`,
  });

  const rowRefs = new Map<
    string,
    {
      readonly row: HTMLElement;
      readonly name: HTMLElement;
      readonly badge: HTMLElement;
    }
  >();

  const zoneListEl = h('div', {
    class: 's1o-zone-list',
    'data-testid': 'sector1-overview-zone-list',
  });

  function ensureZoneRow(zoneId: string) {
    const existing = rowRefs.get(zoneId);
    if (existing) return existing;

    const name = h('span', {
      class: 's1o-zone-name',
      'data-testid': `sector1-zone-name-${zoneId}`,
      text: defaultZoneLabel(zoneId),
    });
    const badge = h('span', {
      class: 's1o-zone-badge',
      'data-testid': `sector1-zone-badge-${zoneId}`,
      text: 'UNCLEARED',
    });
    const row = h(
      'div',
      {
        class: 's1o-zone-row is-uncleared',
        'data-testid': `sector1-zone-row-${zoneId}`,
        'data-zone-id': zoneId,
        'data-status': 'uncleared',
        'data-boss-defeated': 'false',
      },
      name,
      badge,
    );
    zoneListEl.append(row);
    const ref = { row, name, badge };
    rowRefs.set(zoneId, ref);
    return ref;
  }

  for (const zoneId of SECTOR_1_ZONE_IDS) {
    ensureZoneRow(zoneId);
  }

  const outpostStatusEl = h('span', {
    class: 's1o-outpost-status',
    'data-testid': 'sector1-outpost2-status',
    text: 'OUTPOST II: LOCKED',
  });
  const outpostRemainingEl = h('span', {
    class: 's1o-outpost-remaining',
    'data-testid': 'sector1-outpost2-remaining',
    text: '',
  });
  const outpostGateEl = h(
    'div',
    {
      class: 's1o-outpost-gate',
      'data-testid': 'sector1-outpost2-badge',
      'data-locked': 'true',
      'data-gate-state': 'locked_zones',
    },
    outpostStatusEl,
    outpostRemainingEl,
  );

  const el = h(
    'div',
    {
      class: 'sector1-overview',
      'data-testid': 'sector1-overview',
      'data-visible': 'false',
      role: 'region',
      'aria-label': 'Sector 01 zone clearance overview',
      'aria-hidden': 'true',
      hidden: true,
    },
    h(
      'div',
      { class: 's1o-header' },
      h('span', { class: 's1o-kicker', text: 'ZONE CLEARANCE CHECKLIST' }),
      summaryEl,
    ),
    zoneListEl,
    outpostGateEl,
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;

  function setVisible(on: boolean): void {
    if (disposed) return;
    applyVisible(el, Boolean(on));
  }

  function update(overview: Sector1OverviewSnapshot | null | undefined): void {
    if (disposed) return;
    if (!overview) {
      setVisible(false);
      return;
    }

    setVisible(true);
    const normalized = normalizeOverview(overview);
    setText(summaryEl, `SECTOR 01: ${normalized.clearedCount} / ${normalized.totalCount} ZONES CLEARED`);

    const labelById = new Map<string, string>();
    for (const zone of normalized.zones) {
      labelById.set(zone.id, zone.label);
      const ref = ensureZoneRow(zone.id);
      setText(ref.name, zone.label);
      setText(ref.badge, badgeLabelForStatus(zone.status));
      setAttr(ref.row, 'data-status', zone.status);
      setAttr(ref.row, 'data-boss-defeated', zone.bossDefeated ? 'true' : 'false');
      toggleClass(ref.row, 'is-cleared', zone.status === 'cleared');
      toggleClass(ref.row, 'is-in-progress', zone.status === 'in_progress');
      toggleClass(ref.row, 'is-uncleared', zone.status === 'uncleared');
    }

    const isAwaitingExitLore = normalized.gateState === 'awaiting_exit_lore';
    const isAuthorizedOpen = normalized.gateState === 'authorized_open';

    toggleClass(outpostGateEl, 'is-unlocked', normalized.unlocked);
    toggleClass(outpostGateEl, 'is-awaiting-exit-lore', isAwaitingExitLore);
    setAttr(outpostGateEl, 'data-locked', normalized.unlocked ? 'false' : 'true');
    setAttr(
      outpostGateEl,
      'data-gate-state',
      normalized.gateState ?? (normalized.unlocked ? 'authorized_open' : 'locked_zones'),
    );
    setAttr(outpostGateEl, 'title', normalized.blockPrompt);

    if (isAwaitingExitLore) {
      setText(outpostStatusEl, 'OUTPOST II: AWAITING KROLL TRANSIT AUTHORIZATION [!]');
      setText(
        outpostRemainingEl,
        normalized.blockPrompt ?? 'ALL ZONES CLEARED — SPEAK WITH VESPER KROLL TO AUTHORIZE TRANSIT',
      );
    } else if (normalized.unlocked) {
      setText(
        outpostStatusEl,
        isAuthorizedOpen ? 'OUTPOST II: TRANSIT AUTHORIZED — READY' : 'OUTPOST II: UNLOCKED',
      );
      setText(outpostRemainingEl, 'ALL ZONES CLEARED — TRANSIT AUTHORIZED');
    } else {
      const remainingDisplay = normalized.remainingZoneIds.map(
        (id) => `${labelById.get(id) ?? defaultZoneLabel(id)} (${id})`,
      );
      setText(outpostStatusEl, 'OUTPOST II: LOCKED');
      setText(
        outpostRemainingEl,
        remainingDisplay.length > 0
          ? `REMAINING: ${remainingDisplay.join(', ')}`
          : (normalized.blockPrompt ?? 'REMAINING: CLEAR ALL ZONES TO UNLOCK'),
      );
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    detachNode(el);
    cleanupScopedStyleIfUnused(injectedStyle, root);
  }

  return { el, update, setVisible, dispose };
}
