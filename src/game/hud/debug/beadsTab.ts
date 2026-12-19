/**
 * Debug tab: BEADS board (read-only).
 *
 * Columns by status with counts, priority chips, a type filter and text search (id, title,
 * description, notes). Each card expands to description, notes, blocked-by, blocks and children.
 * Clicking a dependency id jumps to that card. Data: `/__dev/beads` or the build snapshot.
 */
import { h, setText } from '../dom';
import { loadDevData } from './devData';
import { asBeadsPayload, type BeadView, filterBeads, groupBeads, indexBeads } from './parsers';
import type { DebugTabMount } from './types';
import { chip, disclosure, emptyState, loading, searchBox, section, toolbar } from './ui';

const STATUS_LABEL: Record<string, string> = {
  in_progress: 'IN PROGRESS',
  open: 'OPEN',
  blocked: 'BLOCKED',
  deferred: 'DEFERRED',
  closed: 'CLOSED (RECENT)',
};

function card(b: BeadView, jump: (id: string) => void): HTMLElement {
  const links = (label: string, ids: string[]) =>
    ids.length === 0
      ? null
      : h(
          'div',
          { class: 'dbgx-deps small mono' },
          `${label} `,
          ...ids.map((id) => {
            const btn = h('button', { type: 'button', class: 'dbgx-link mono', text: id });
            btn.addEventListener('click', () => jump(id));
            return btn;
          }),
        );
  const body = h(
    'div',
    { class: 'dbgx-bead-body small' },
    b.description ? h('p', { class: 'dbgx-pre', text: b.description }) : null,
    b.notes ? h('p', { class: 'dbgx-pre dbgx-notes', text: `NOTES: ${b.notes}` }) : null,
    links('BLOCKED BY →', b.blockedBy),
    links('BLOCKS →', b.blocks),
    links('CHILDREN →', b.children),
    b.parent ? links('PARENT →', [b.parent]) : null,
    h('div', {
      class: 'muted small mono',
      text: [b.updated_at && `updated ${b.updated_at}`, b.closed_at && `closed ${b.closed_at}`]
        .filter(Boolean)
        .join('  |  '),
    }),
  );
  const d = disclosure(
    [
      chip(`P${b.priority ?? '?'}`, `prio-${b.priority ?? 'x'}`),
      chip((b.issue_type ?? 'task').toUpperCase(), 'type'),
      b.blockedBy.length ? chip(`BLOCKED ×${b.blockedBy.length}`, 'warn') : '',
      h('span', { class: 'mono small dbgx-id', text: b.id }),
      h('span', { class: 'dbgx-title', text: b.title }),
    ],
    body,
  );
  d.dataset.beadId = b.id;
  d.classList.add('dbgx-bead');
  return d;
}

export const mountBeadsTab: DebugTabMount = () => {
  const el = section(loading('BEADS'));
  el.dataset.testid = 'dbg-beads';
  let disposed = false;

  void loadDevData('beads').then((res) => {
    if (disposed) return;
    const payload = res.ok ? asBeadsPayload(res.data) : null;
    if (!payload || payload.issues.length === 0) {
      el.replaceChildren(emptyState('dbg-beads-empty', res.ok ? 'No beads returned by bd.' : res.reason));
      return;
    }
    const all = indexBeads(payload.issues);
    const types = [...new Set(all.map((b) => b.issue_type ?? 'task'))].sort();
    const filter = { text: '', type: '' };
    const board = h('div', { class: 'dbgx-board' });
    const summary = h('span', { class: 'muted small mono' });

    const jump = (id: string) => {
      const target = board.querySelector<HTMLDetailsElement>(`[data-bead-id="${CSS.escape(id)}"]`);
      if (!target) return;
      target.open = true;
      target.scrollIntoView({ block: 'nearest' });
      target.querySelector('summary')?.focus();
    };

    const render = () => {
      const shown = filterBeads(all, filter);
      setText(summary, `${shown.length}/${all.length} beads  ·  ${res.ok ? res.from : ''}`);
      board.replaceChildren(
        ...groupBeads(shown)
          .filter(([, list]) => list.length > 0)
          .map(([status, list]) =>
            h(
              'div',
              { class: 'dbgx-col', 'data-status': status },
              h('h4', {
                class: 'dbg-group-title',
                text: `${STATUS_LABEL[status] ?? status.toUpperCase()} (${list.length})`,
              }),
              ...list.map((b) => card(b, jump)),
            ),
          ),
      );
    };

    const typeSel = h(
      'select',
      { class: 'dbgx-select mono', 'aria-label': 'Filter by type' },
      h('option', { value: '', text: 'ALL TYPES' }),
      ...types.map((t) => h('option', { value: t, text: t.toUpperCase() })),
    );
    typeSel.addEventListener('change', () => {
      filter.type = typeSel.value;
      render();
    });
    const counts = groupBeads(all)
      .filter(([, l]) => l.length > 0)
      .map(([s, l]) => chip(`${STATUS_LABEL[s] ?? s} ${l.length}`, `status-${s}`));

    el.replaceChildren(
      toolbar(
        searchBox(
          'Search beads (id, title, description, notes)',
          (q) => {
            filter.text = q;
            render();
          },
          'dbg-beads-search',
        ),
        typeSel,
        summary,
      ),
      h('div', { class: 'dbgx-chips' }, ...counts),
      payload.error ? emptyState('dbg-beads-error', `bd reported: ${payload.error}`) : '',
      board,
    );
    render();
  });

  return {
    el,
    dispose() {
      disposed = true;
    },
  };
};
