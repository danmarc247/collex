/** Sector 01 clearance matrix: one node per zone. */

import {
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_ZONE_IDS,
  type Sector01ZoneId,
} from '../../../sim/npc/hubProgression';
import { h, setAttr, setText, toggleClass } from '../dom';
import { SECTOR_01_ZONE_DIRECTORY } from './directory.data';

interface ZoneNodeRef {
  readonly id: Sector01ZoneId;
  readonly root: HTMLElement;
  readonly badge: HTMLElement;
}

export function createSector1Zones() {
  const wingSummaryEl = h('span', {
    class: 'twp-section-summary',
    'data-testid': 'telemetry-wall-wings-summary',
    text: `0/${SECTOR_01_TOTAL_ZONES} CLEARED`,
  });

  const zoneNodes: ZoneNodeRef[] = SECTOR_01_ZONE_IDS.map((zoneId) => {
    const meta = SECTOR_01_ZONE_DIRECTORY[zoneId];
    const badge = h('span', {
      class: 'twp-wing-badge',
      'data-testid': `telemetry-wall-zone-badge-${zoneId}`,
      text: '[--] LOCKED',
    });
    const node = h(
      'li',
      {
        class: 'twp-wing-node is-locked',
        'data-testid': `telemetry-wall-zone-${zoneId}`,
        'data-zone-id': zoneId,
        'data-cleared': 'false',
      },
      h('div', { class: 'twp-wing-top' }, h('span', { class: 'twp-wing-code', text: meta.code }), badge),
      h('div', { class: 'twp-wing-name', text: meta.label }),
    );
    return { id: zoneId, root: node, badge };
  });

  const wingsSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-wings-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-wings-heading',
        text: 'SECTOR 01 CLEARANCE MATRIX',
      }),
      wingSummaryEl,
    ),
    h(
      'ul',
      { class: 'twp-wing-grid', 'data-testid': 'telemetry-wall-wings' },
      ...zoneNodes.map((n) => n.root),
    ),
  );

  return {
    el: wingsSection,
    update(clearedSet: ReadonlySet<Sector01ZoneId>): void {
      setText(wingSummaryEl, `${clearedSet.size}/${SECTOR_01_TOTAL_ZONES} CLEARED`);
      for (const node of zoneNodes) {
        const isCleared = clearedSet.has(node.id);
        toggleClass(node.root, 'is-cleared', isCleared);
        toggleClass(node.root, 'is-locked', !isCleared);
        setAttr(node.root, 'data-cleared', isCleared ? 'true' : 'false');
        setText(node.badge, isCleared ? '[OK] CLEARED' : '[--] LOCKED');
      }
    },
  };
}
