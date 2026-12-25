/** A number in the HUD that rolls to its new value. The first value is written at once. */
import { rollCounter } from '../../engine/motion';

export interface RollingText {
  /** `format` writes the whole text, so a readout like "80 / 120" rolls its first number only. */
  set(value: number, format?: (shown: number) => string): void;
}

const whole = (shown: number): string => String(Math.floor(shown));

export function createRollingText(el: HTMLElement): RollingText {
  let target: number | null = null;
  let shown = 0;
  let settled = '';
  let lastFormat: ((shown: number) => string) | null = null;
  return {
    set(value, format = whole) {
      if (value === target && format === lastFormat) return;
      const text = format(value);
      if (value === target && text === settled) return;
      const first = target === null;
      target = value;
      settled = text;
      lastFormat = format;
      rollCounter(el, first ? value : shown, value, {
        format: (v) => {
          shown = v;
          return format(v);
        },
      });
    },
  };
}
