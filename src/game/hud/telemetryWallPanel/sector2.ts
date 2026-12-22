/** Sector 02: zone clearance, boss plaques, standing and operators of Outpost II. */

import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../../sim/content/contracts';
import {
  OUTPOST_02_OPERATOR_DIRECTORY,
  SECTOR_02_ZONE_DIRECTORY,
  SECTOR_02_ZONE_IDS,
} from '../../contracts/outpostSnapshots';
import { h, setAttr, setHidden, setText, toggleClass } from '../dom';

interface Sector2ZoneNodeRef {
  readonly id: Sector2ZoneIdContract;
  readonly root: HTMLElement;
  readonly badge: HTMLElement;
}

interface Sector2BossRef {
  readonly key: Sector2ZoneIdContract | 'capstone';
  readonly root: HTMLElement;
  readonly status: HTMLElement;
}

function createZoneNode(zoneId: Sector2ZoneIdContract): Sector2ZoneNodeRef {
  const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
  const badge = h('span', {
    class: 'twp-wing-badge',
    'data-testid': `telemetry-wall-s2-zone-badge-${zoneId}`,
    text: '[--] LOCKED',
  });
  const rootNode = h(
    'li',
    {
      class: 'twp-wing-node is-locked',
      'data-testid': `telemetry-wall-s2-zone-${zoneId}`,
      'data-zone-id': zoneId,
      'data-cleared': 'false',
    },
    h('div', { class: 'twp-wing-top' }, h('span', { class: 'twp-wing-code', text: meta.code }), badge),
    h('div', { class: 'twp-wing-name', text: meta.label }),
  );
  return { id: zoneId, root: rootNode, badge };
}

function createZoneBoss(zoneId: Sector2ZoneIdContract): Sector2BossRef {
  const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
  const status = h('span', {
    class: 'twp-boss-entry-badge',
    'data-testid': `telemetry-wall-s2-boss-status-${zoneId}`,
    text: 'PENDING',
  });
  const item = h(
    'li',
    {
      class: 'twp-boss-entry is-pending',
      'data-testid': `telemetry-wall-s2-boss-${zoneId}`,
      'data-defeated': 'false',
    },
    h(
      'div',
      { class: 'twp-boss-entry-top' },
      h('span', { class: 'twp-boss-entry-zone', text: `${meta.code} · ${meta.label}` }),
      status,
    ),
    h('div', { class: 'twp-boss-entry-name', text: meta.bossName }),
  );
  return { key: zoneId, root: item, status };
}

function createCapstoneBoss(): Sector2BossRef {
  const status = h('span', {
    class: 'twp-boss-entry-badge',
    'data-testid': 'telemetry-wall-s2-boss-status-capstone',
    text: 'PENDING',
  });
  const item = h(
    'li',
    {
      class: 'twp-boss-entry is-pending',
      'data-testid': 'telemetry-wall-s2-boss-capstone',
      'data-defeated': 'false',
    },
    h(
      'div',
      { class: 'twp-boss-entry-top' },
      h('span', { class: 'twp-boss-entry-zone', text: 'S2-CAP · FOUNDRY CAPSTONE' }),
      status,
    ),
    h('div', { class: 'twp-boss-entry-name', text: 'COBALT LEVIATHAN' }),
  );
  return { key: 'capstone', root: item, status };
}

export function createSector2() {
  const s2ZoneSummaryEl = h('span', {
    class: 'twp-section-summary',
    'data-testid': 'telemetry-wall-sector2-summary',
    text: '0/3 CLEARED',
  });
  const s2StandingSummaryEl = h('div', {
    class: 'twp-stat-sub',
    'data-testid': 'telemetry-wall-sector2-standing',
    text: 'RESTOCK TIER 1 · STANDING T0 (0 PTS) · EXITS CLOSED',
  });
  const s2ZoneNodes = SECTOR_02_ZONE_IDS.map(createZoneNode);
  const s2BossRosterItems = [...SECTOR_02_ZONE_IDS.map(createZoneBoss), createCapstoneBoss()];

  const s2OperatorNodes = OUTPOST_02_OPERATOR_DIRECTORY.map((op) =>
    h(
      'li',
      {
        class: 'twp-debrief-row is-clear',
        'data-testid': `telemetry-wall-s2-op-${op.id}`,
      },
      h(
        'div',
        { class: 'twp-debrief-info' },
        h(
          'div',
          { class: 'twp-debrief-identity' },
          h('span', { class: 'twp-debrief-callsign', text: op.callsign }),
          h('span', { class: 'twp-debrief-name', text: op.displayName }),
        ),
        h('div', { class: 'twp-debrief-role', text: op.roleLabel }),
      ),
      h('div', { class: 'twp-debrief-state' }, h('span', { class: 'twp-debrief-status', text: 'ACTIVE' })),
    ),
  );

  const sector2Section = h(
    'section',
    {
      class: 'twp-section',
      'data-testid': 'telemetry-wall-sector2-section',
      'aria-labelledby': 'twp-sector2-heading',
      hidden: true,
    },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-sector2-heading',
        text: 'SECTOR 02 // FOUNDRY TELEMETRY & BOSS PLAQUES',
      }),
      s2ZoneSummaryEl,
    ),
    s2StandingSummaryEl,
    h(
      'ul',
      { class: 'twp-wing-grid', 'data-testid': 'telemetry-wall-s2-zones' },
      ...s2ZoneNodes.map((n) => n.root),
    ),
    h(
      'ul',
      { class: 'twp-boss-roster', 'data-testid': 'telemetry-wall-s2-boss-roster' },
      ...s2BossRosterItems.map((b) => b.root),
    ),
    h('ul', { class: 'twp-debrief-list', 'data-testid': 'telemetry-wall-s2-operators' }, ...s2OperatorNodes),
  );
  setHidden(sector2Section, true);

  return {
    el: sector2Section,
    update(outpost2: Outpost2ServiceHudStateContract | null | undefined): void {
      const s2Cleared = new Set<string>(
        SECTOR_02_ZONE_IDS.filter((id) => outpost2?.zoneClearances?.[id] === 'cleared'),
      );
      const exitsAuthorized =
        s2Cleared.size >= SECTOR_02_ZONE_IDS.length || Boolean(outpost2?.capstoneDefeated);
      setText(s2ZoneSummaryEl, `${s2Cleared.size}/3 CLEARED`);
      setText(
        s2StandingSummaryEl,
        outpost2
          ? `RESTOCK TIER ${outpost2.restockTier} · STANDING T${outpost2.standingTier} (${outpost2.standingPoints} PTS) · ${exitsAuthorized ? 'EXITS AUTHORIZED' : 'EXITS SEALED'}`
          : 'RESTOCK TIER 1 · STANDING T1 (0 PTS) · EXITS SEALED',
      );
      for (const zNode of s2ZoneNodes) {
        const cleared = s2Cleared.has(zNode.id);
        toggleClass(zNode.root, 'is-cleared', cleared);
        toggleClass(zNode.root, 'is-locked', !cleared);
        setAttr(zNode.root, 'data-cleared', cleared ? 'true' : 'false');
        setText(zNode.badge, cleared ? '[OK] CLEARED' : '[--] LOCKED');
      }
      for (const bNode of s2BossRosterItems) {
        const defeated =
          bNode.key === 'capstone' ? Boolean(outpost2?.capstoneDefeated) : s2Cleared.has(bNode.key);
        toggleClass(bNode.root, 'is-neutralized', defeated);
        toggleClass(bNode.root, 'is-pending', !defeated);
        setAttr(bNode.root, 'data-defeated', defeated ? 'true' : 'false');
        setText(bNode.status, defeated ? 'NEUTRALIZED' : 'PENDING');
      }
    },
  };
}
