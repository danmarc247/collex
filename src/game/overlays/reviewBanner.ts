import { h } from '../contracts/dom';
import type { Review } from '../contracts/reviews';

export function showReviewBanner(review: Review) {
  const exit = h('a', { href: '?', text: 'BACK TO TITLE' });
  exit.style.color = 'var(--ui-warn-ink)';
  const banner = h(
    'aside',
    { class: 'review-banner', 'data-testid': 'review-banner', title: review.check },
    `REVIEW · ${review.issue} · SAVING OFF  `,
    exit,
  );
  banner.style.cssText =
    'position:fixed;bottom:0;left:50%;transform:translateX(-50%);z-index:2147483646;background:var(--ui-surface-raised);color:var(--ui-ink);font:12px monospace;padding:5px 9px;white-space:nowrap;pointer-events:auto';
  document.body.append(banner);
  return () => banner.remove();
}
