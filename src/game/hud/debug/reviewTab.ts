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
    const query = new URLSearchParams({ review: r.id });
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
    const row = h(
      'div',
      { class: 'dbg-review-row' },
      h('span', {}, h('strong', { text: r.issue }), r.check),
      jump,
      copy,
    );
    jump.setAttribute('aria-label', `Jump to ${r.issue} ${r.id}`);
    copy.setAttribute('aria-label', `Copy keep for ${r.issue} ${r.id}`);
    el.append(row);
  }
  return { el };
};
