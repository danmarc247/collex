/** Debrief status of the hub operators, with a mark on unread ones. */

import {
  type DebriefBeaconsSnapshot,
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  type HubOperatorId,
} from '../../../sim/npc/hubProgression';
import { h, setAttr, setHidden, setText, toggleClass } from '../dom';

interface DebriefRowRef {
  readonly id: HubOperatorId;
  readonly root: HTMLElement;
  readonly marker: HTMLElement;
  readonly status: HTMLElement;
}

export function createDebriefs() {
  const debriefSummaryEl = h('span', {
    class: 'twp-section-summary is-clear',
    'data-testid': 'telemetry-wall-debrief-summary',
    text: 'ALL CHANNELS CLEAR',
  });

  const debriefRows: DebriefRowRef[] = HUB_OPERATOR_IDS.map((opId) => {
    const desc = HUB_OPERATOR_DIRECTORY[opId];
    const marker = h('span', {
      class: 'twp-debrief-marker',
      'data-testid': `telemetry-wall-debrief-marker-${opId}`,
      'aria-label': `${desc.displayName} unread debrief`,
      hidden: true,
      text: '!',
    });
    setHidden(marker, true);

    const status = h('span', {
      class: 'twp-debrief-status',
      'data-testid': `telemetry-wall-debrief-status-${opId}`,
      text: 'CLEAR',
    });

    const row = h(
      'li',
      {
        class: 'twp-debrief-row is-clear',
        'data-testid': `telemetry-wall-debrief-${opId}`,
        'data-operator-id': opId,
        'data-unread': 'false',
      },
      h(
        'div',
        { class: 'twp-debrief-info' },
        h(
          'div',
          { class: 'twp-debrief-identity' },
          h('span', { class: 'twp-debrief-callsign', text: desc.callsign }),
          h('span', { class: 'twp-debrief-name', text: desc.displayName }),
        ),
        h('div', { class: 'twp-debrief-role', text: `${desc.roleLabel} · ${desc.bayLabel}` }),
      ),
      h('div', { class: 'twp-debrief-state' }, marker, status),
    );
    return { id: opId, root: row, marker, status };
  });

  const debriefSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-debriefs-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-debriefs-heading',
        text: 'OPERATOR DEBRIEF STATUS',
      }),
      debriefSummaryEl,
    ),
    h(
      'ul',
      { class: 'twp-debrief-list', 'data-testid': 'telemetry-wall-debriefs' },
      ...debriefRows.map((r) => r.root),
    ),
  );

  return {
    el: debriefSection,
    update(debriefs: DebriefBeaconsSnapshot | null | undefined): void {
      let totalUnread = 0;
      for (const row of debriefRows) {
        const op = debriefs?.operators[row.id];
        const unreadCount =
          typeof op?.unreadCount === 'number' && Number.isFinite(op.unreadCount)
            ? Math.max(0, Math.floor(op.unreadCount))
            : 0;
        const hasUnread = Boolean(op?.hasUnread || unreadCount > 0 || op?.overheadMarker === '!');
        if (hasUnread) {
          totalUnread += unreadCount > 0 ? unreadCount : 1;
        }

        toggleClass(row.root, 'is-unread', hasUnread);
        toggleClass(row.root, 'is-clear', !hasUnread);
        setAttr(row.root, 'data-unread', hasUnread ? 'true' : 'false');
        setAttr(row.root, 'data-marker', hasUnread ? '!' : '');
        setHidden(row.marker, !hasUnread);
        setText(row.marker, '!');
        setText(row.status, hasUnread ? (unreadCount > 0 ? `${unreadCount} UNREAD` : 'UNREAD') : 'CLEAR');
      }

      const anyUnread = totalUnread > 0;
      toggleClass(debriefSummaryEl, 'is-alert', anyUnread);
      toggleClass(debriefSummaryEl, 'is-clear', !anyUnread);
      setText(debriefSummaryEl, anyUnread ? `${totalUnread} UNREAD` : 'ALL CHANNELS CLEAR');
    },
  };
}
