/** A review alternative to the title lettering. Only loaded with the debug console. */
import { svg } from '../dom';

// Each 24-unit cell has a 16-unit live width. Allow two units for the upper shift.
// Square caps extend 0.625 above and below the cut, leaving y=13.5…14.5 clear.
const strokes = [
  ['C', 'M14 3L3 3L0 6L0 12.875', 'M0 15.125L0 18L3 21L14 21'],
  ['O', 'M0 12.875L0 6L3 3L11 3L14 6L14 12.875', 'M0 15.125L0 18L3 21L11 21L14 18L14 15.125'],
  ['L', 'M0 3L0 12.875', 'M0 15.125L0 21L14 21'],
  ['L', 'M0 3L0 12.875', 'M0 15.125L0 21L14 21'],
  ['E', 'M14 3L0 3L0 12.875M0 11L10 11', 'M0 15.125L0 21L14 21'],
  ['X', 'M0 3L7.68 12.875M14 3L6.32 12.875', 'M9.43 15.125L14 21M4.57 15.125L0 21'],
] as const;

export const letters = strokes.map(([name, top, bottom], i) => {
  const shift = (d: string, offset: number) =>
    d.replace(/([ML])([\d.]+)/g, (_, command, x) => command + String(i * 24 + 4 + offset + Number(x)));
  return { name, upper: shift(top, 2), lower: shift(bottom, 0) };
});

export function wordmark(size: number): SVGElement {
  const root = svg('svg', {
    viewBox: '0 0 144 24',
    width: size * 6,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.25,
    'stroke-linecap': 'square',
    'stroke-linejoin': 'miter',
    focusable: 'false',
    'aria-hidden': 'true',
    'data-icon': 'wordmark',
  });
  for (const l of letters)
    root.append(
      svg('g', { 'data-letter': l.name }, svg('path', { d: l.upper }), svg('path', { d: l.lower })),
    );
  return root;
}
