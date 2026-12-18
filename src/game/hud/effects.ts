/** Interface decay effect: a scanline and jitter overlay that grows with decay (off with reduced motion). */
import { h, setStyle, toggleClass } from './dom';
import type { Part } from './part';

export function createDecayFx(): Part {
  const el = h('div', { class: 'decay-fx', 'aria-hidden': 'true' });
  return {
    el,
    update(s) {
      const d = Math.max(0, Math.min(1, s.decay));
      setStyle(el, '--decay', d.toFixed(2));
      toggleClass(el, 'decay-on', d > 0.05);
      toggleClass(el, 'decay-jitter', d > 0.5 && !s.settings.reducedMotion);
      toggleClass(el, 'decay-still', s.settings.reducedMotion);
    },
  };
}
