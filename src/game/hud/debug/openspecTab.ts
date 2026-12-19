/**
 * Debug tab: OPENSPEC tree (read-only).
 *
 * change -> capability -> requirement -> scenarios, with a task progress bar per change (from the
 * `tasks.md` checkboxes) and per task section, plus the current specs under openspec/specs/.
 * Search filters requirements and scenarios by name or text. Data: `/__dev/openspec` or snapshot.
 */
import { h, setText } from '../dom';
import { loadDevData } from './devData';
import {
  asOpenSpecPayload,
  buildOpenSpecView,
  type OpenSpecCapability,
  type OpenSpecView,
  type SpecRequirement,
} from './parsers';
import type { DebugTabMount } from './types';
import { chip, disclosure, emptyState, loading, progress, searchBox, section, toolbar } from './ui';

function matchReq(r: SpecRequirement, q: string): boolean {
  if (!q) return true;
  const hay = [r.name, r.body, ...r.scenarios.flatMap((s) => [s.name, s.body])].join('\n').toLowerCase();
  return hay.includes(q);
}

function capabilityNode(cap: OpenSpecCapability, q: string, open: boolean): HTMLElement | null {
  const reqs = cap.requirements.filter((r) => matchReq(r, q));
  if (q && reqs.length === 0 && !cap.name.toLowerCase().includes(q)) return null;
  const scen = reqs.reduce((n, r) => n + r.scenarios.length, 0);
  const d = disclosure(
    [h('strong', { class: 'mono', text: cap.name }), chip(`${reqs.length} REQ`), chip(`${scen} SCN`)],
    ...reqs.map((r) =>
      disclosure(
        [
          r.op ? chip(r.op, `op-${r.op.toLowerCase()}`) : '',
          h('span', { text: r.name }),
          chip(`${r.scenarios.length}`, 'muted-chip'),
        ],
        r.body ? h('p', { class: 'dbgx-pre small muted', text: r.body }) : '',
        h(
          'ul',
          { class: 'dbgx-scenarios' },
          ...r.scenarios.map((s) =>
            h(
              'li',
              {},
              h('strong', { class: 'small', text: `Scenario: ${s.name}` }),
              s.body ? h('div', { class: 'dbgx-pre small mono muted', text: s.body }) : '',
            ),
          ),
        ),
      ),
    ),
  );
  d.open = open;
  d.classList.add('dbgx-cap');
  return d;
}

function renderTree(view: OpenSpecView, query: string): HTMLElement[] {
  const q = query.trim().toLowerCase();
  const out: HTMLElement[] = [];
  for (const c of view.changes) {
    const capsEls = c.capabilities
      .map((cap) => capabilityNode(cap, q, q !== ''))
      .filter((x): x is HTMLElement => x !== null);
    if (q && capsEls.length === 0 && !c.name.toLowerCase().includes(q)) continue;
    const reqTotal = c.capabilities.reduce((n, cap) => n + cap.requirements.length, 0);
    const d = disclosure(
      [
        h('strong', { class: 'mono', text: c.name }),
        c.archived ? chip('ARCHIVED', 'muted-chip') : chip('ACTIVE', 'live'),
        progress(c.tasks.done, c.tasks.total),
        chip(`${c.capabilities.length} CAP · ${reqTotal} REQ`),
      ],
      c.summary ? h('p', { class: 'small muted', text: c.summary }) : '',
      c.tasks.sections.length
        ? h(
            'div',
            { class: 'dbgx-task-sections' },
            ...c.tasks.sections.map((s) =>
              h(
                'div',
                { class: 'dbgx-task-row small' },
                h('span', { text: s.title }),
                progress(s.done, s.total),
              ),
            ),
          )
        : '',
      ...capsEls,
    );
    d.open = q !== '' || !c.archived;
    d.classList.add('dbgx-change');
    d.dataset.change = c.name;
    out.push(d);
  }
  const cur = view.current
    .map((cap) => capabilityNode(cap, q, q !== ''))
    .filter((x): x is HTMLElement => x !== null);
  out.push(
    h('h4', { class: 'dbg-group-title', text: `CURRENT SPECS — openspec/specs/ (${view.current.length})` }),
  );
  if (cur.length) out.push(...cur);
  else out.push(h('div', { class: 'muted small mono', text: 'No current specs yet (nothing archived).' }));
  return out;
}

export const mountOpenSpecTab: DebugTabMount = () => {
  const el = section(loading('OPENSPEC'));
  el.dataset.testid = 'dbg-openspec';
  let disposed = false;

  void loadDevData('openspec').then((res) => {
    if (disposed) return;
    const payload = res.ok ? asOpenSpecPayload(res.data) : null;
    if (!payload || (payload.changes.length === 0 && Object.keys(payload.specs).length === 0)) {
      el.replaceChildren(
        emptyState('dbg-openspec-empty', res.ok ? 'No OpenSpec changes or specs found.' : res.reason),
      );
      return;
    }
    const view = buildOpenSpecView(payload);
    const tree = h('div', { class: 'dbgx-tree' });
    const summary = h('span', { class: 'muted small mono' });
    const totals = view.changes.reduce(
      (a, c) => ({ done: a.done + c.tasks.done, total: a.total + c.tasks.total }),
      { done: 0, total: 0 },
    );
    const render = (q: string) => {
      tree.replaceChildren(...renderTree(view, q));
      setText(summary, `${view.changes.length} changes · ${res.ok ? res.from : ''}`);
    };
    el.replaceChildren(
      toolbar(
        searchBox('Search requirements and scenarios', render, 'dbg-openspec-search'),
        h('span', { class: 'small mono', text: 'ALL TASKS' }),
        progress(totals.done, totals.total),
        summary,
      ),
      tree,
    );
    render('');
  });

  return {
    el,
    dispose() {
      disposed = true;
    },
  };
};
