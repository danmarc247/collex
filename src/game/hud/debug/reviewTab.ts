import { reviews } from '../../contracts/reviews';
import { h } from '../dom';
import type { DebugTabMount } from './types';

export const mountReviewTab: DebugTabMount = ({ log }) => {
  const el = h(
    'div',
    { class: 'dbg-section' },
    h('h4', { class: 'dbg-group-title', text: 'OPEN CHECKS · TEMPORARY CHARACTERS · SAVING OFF' }),
  );
  for (const r of reviews) {
    const query = new URLSearchParams({ debug: '1', review: r.id });
    if (new URLSearchParams(location.search).get('forceWebGL') === '1') query.set('forceWebGL', '1');
    const jump = h('a', {
      class: 'dbg-btn accent',
      href: `?${query}`,
      target: '_blank',
      rel: 'noopener',
      text: 'JUMP ↗',
    });
    const copy = h('button', { class: 'dbg-btn', type: 'button', text: 'COPY KEEP' });
    copy.onclick = async () => {
      const answer = `${r.issue} ${r.id} keep`;
      try {
        await navigator.clipboard.writeText(answer);
        log(`Copied ${answer}`);
      } catch {
        log(answer);
      }
    };
    const row = h('div', {}, h('strong', { text: r.issue }), h('span', { text: r.check }), jump, copy);
    row.style.cssText =
      'display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #444';
    row.children[1]?.setAttribute('style', 'flex:1 1 240px');
    el.append(row);
  }
  return { el };
};
