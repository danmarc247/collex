import { expect, test } from 'vitest';
import { reviews } from '../../src/game/contracts/reviews';
import { mountReviewTab } from '../../src/game/hud/debug/reviewTab';
import { showReviewBanner } from '../../src/game/hud/reviewBanner';

test('Review lists only ready checks with safe jump links and a way home', () => {
  const tab = mountReviewTab({ log: () => {} });
  const links = Array.from(tab.el.querySelectorAll('a'));
  expect(links).toHaveLength(reviews.length);
  for (const [index, r] of reviews.entries()) {
    const link = links[index]!;
    expect(link.parentElement?.textContent).toContain(r.issue);
    expect(link.parentElement?.textContent).toContain(r.check);
    expect(link.rel).toBe('noopener');
    const url = new URL(link.href);
    expect(url.searchParams.get('review')).toBe(r.id);
    expect(url.searchParams.get('debug')).toBe('1');
    expect(url.searchParams.has('save')).toBe(false);
    const remove = showReviewBanner(r);
    const banner = document.querySelector('[data-testid="review-banner"]');
    expect(banner?.textContent).toContain('SAVING OFF');
    expect(banner?.querySelector('a')?.getAttribute('href')).toBe('?debug=1');
    remove();
  }
});
