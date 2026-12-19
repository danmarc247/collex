/**
 * Shared building blocks for the debug-view tabs: section shell, search box, chips, progress
 * bars, empty and loading states. Importing this module brings in debug.css.
 */
import './debug.css';
import { h } from '../dom';

export function section(...children: (Node | string)[]): HTMLElement {
  return h('div', { class: 'dbg-section' }, ...children);
}

export function emptyState(testid: string, msg: string): HTMLElement {
  return h('div', { class: 'dbgx-empty mono', 'data-testid': testid, role: 'status', text: msg });
}

export function loading(label: string): HTMLElement {
  return h('div', { class: 'dbgx-empty mono', role: 'status', text: `LOADING ${label}...` });
}

export function searchBox(
  placeholder: string,
  onInput: (q: string) => void,
  testid?: string,
): HTMLInputElement {
  const input = h('input', {
    type: 'search',
    class: 'dbgx-search mono',
    placeholder,
    'aria-label': placeholder,
    'data-testid': testid,
  });
  input.addEventListener('input', () => onInput(input.value));
  // Keys typed here must not reach the game or the HUD shortcuts.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  return input;
}

export function chip(text: string, cls = ''): HTMLElement {
  return h('span', { class: `dbgx-chip ${cls}`.trim(), text });
}

export function progress(done: number, total: number): HTMLElement {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const fill = h('span', { class: 'dbgx-progress-fill' });
  fill.style.width = `${pct}%`;
  return h(
    'span',
    {
      class: 'dbgx-progress',
      role: 'progressbar',
      'aria-valuemin': 0,
      'aria-valuemax': total,
      'aria-valuenow': done,
      title: `${done} / ${total} tasks`,
    },
    fill,
    h('span', { class: 'dbgx-progress-label mono', text: `${done}/${total}` }),
  );
}

export function toolbar(...children: (Node | string)[]): HTMLElement {
  return h('div', { class: 'dbgx-toolbar' }, ...children);
}

/** A <details> disclosure (keyboard reachable without extra code). */
export function disclosure(summary: (Node | string)[], ...body: (Node | string)[]): HTMLDetailsElement {
  return h('details', { class: 'dbgx-details' }, h('summary', {}, ...summary), ...body);
}
