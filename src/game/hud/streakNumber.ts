/**
 * A number whose digits are set once and only moved: every place holds a strip with 0 to 9, and a new value slides
 * the strip by whole digits. A change costs no layout and no new text. The number of places changes the layout, at 10, 100 and 1000.
 */
import { h, setHidden } from './dom';

export const PLACES = 4;
export const LARGEST = 10 ** PLACES - 1;
const STRIP = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';

export function createStreakNumber() {
  const strips = Array.from({ length: PLACES }, () => h('span', { class: 'ac-strip', text: STRIP }));
  const places = strips.map((strip) => h('span', { class: 'ac-place', hidden: true }, strip));
  const el = h('span', { class: 'ac-digits' }, ...places);
  const shown = new Int8Array(PLACES).fill(-1);
  return {
    el,
    /** The digit in front, for its optical margin. */
    first: () => shown.find((digit) => digit >= 0) ?? 0,
    /** `value` from 0 to `LARGEST`. Unused places in front are taken out, so the number starts at the left edge. */
    write(value: number) {
      let rest = value;
      for (let i = PLACES - 1; i >= 0; i--) {
        const digit = rest === 0 && i < PLACES - 1 ? -1 : rest % 10;
        rest = Math.floor(rest / 10);
        if (digit === shown[i]) continue;
        const place = places[i];
        const strip = strips[i];
        if (!place || !strip) continue;
        if (digit < 0 || (shown[i] ?? -1) < 0) setHidden(place, digit < 0);
        if (digit >= 0) strip.style.transform = `translateY(${digit * -10}%)`;
        shown[i] = digit;
      }
    },
  };
}
