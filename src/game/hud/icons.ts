/** Inline SVG icons: currencies and tier shapes. Tier is conveyed by shape AND pip count, not colour. */
import type { Tier } from '../../sim/items/types';
import { svg } from './dom';

export type CurrencyKey = 'scrip' | 'tape' | 'redactions';

/** Convert 0xRRGGBB to a CSS colour. */
export function cssColor(n: number): string {
  return `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function currencyIcon(kind: CurrencyKey): SVGElement {
  const root = svg('svg', {
    viewBox: '0 0 16 16',
    width: 14,
    height: 14,
    'aria-hidden': 'true',
    class: 'icon',
  });
  if (kind === 'scrip') {
    // A coin with a slot.
    root.append(
      svg('circle', { cx: 8, cy: 8, r: 6.5, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }),
    );
    root.append(svg('rect', { x: 7, y: 4, width: 2, height: 8, fill: 'currentColor' }));
  } else if (kind === 'tape') {
    // A roll of tape with a hole.
    root.append(svg('circle', { cx: 8, cy: 8, r: 6.5, fill: 'currentColor' }));
    root.append(svg('circle', { cx: 8, cy: 8, r: 2.5, fill: '#07090c' }));
    root.append(svg('rect', { x: 12, y: 11, width: 4, height: 2, fill: 'currentColor' }));
  } else {
    // A redaction bar.
    root.append(svg('rect', { x: 1, y: 5, width: 14, height: 6, fill: 'currentColor' }));
    root.append(svg('path', { d: 'M1 2h6M1 14h9', stroke: 'currentColor', 'stroke-width': 1, fill: 'none' }));
  }
  return root;
}

/** Path per tier (viewBox 0 0 16 16): circle, square, diamond, triangle, pentagon, star. */
const TIER_PATHS: Record<Tier, string> = {
  1: 'M8 2a6 6 0 1 0 0.01 0z',
  2: 'M2.5 2.5h11v11h-11z',
  3: 'M8 1.5l6.5 6.5-6.5 6.5-6.5-6.5z',
  4: 'M8 1.5l7 12.5h-14z',
  5: 'M8 1.2l6.6 4.8-2.5 7.8h-8.2l-2.5-7.8z',
  6: 'M8 0.8l2.1 4.6 5 .6-3.7 3.4 1 5-4.4-2.5-4.4 2.5 1-5-3.7-3.4 5-.6z',
};

/** A tier badge: shape in the tier colour, tier number inside as text. */
export function tierShape(tier: Tier, color: string): SVGElement {
  const root = svg('svg', {
    viewBox: '0 0 16 16',
    width: 16,
    height: 16,
    'aria-hidden': 'true',
    class: 'icon tier-shape',
  });
  root.append(svg('path', { d: TIER_PATHS[tier], fill: color, stroke: '#07090c', 'stroke-width': 0.8 }));
  return root;
}

/** Pips string: one filled pip per tier, e.g. "●●●○○○". Text, so colour-blind safe. */
export function tierPips(tier: Tier): string {
  return '●'.repeat(tier) + '○'.repeat(6 - tier);
}
