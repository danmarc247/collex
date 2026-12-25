/** Interface decay effect: a scanline and jitter overlay that grows with decay (off with reduced motion). */
import { h, setHidden, toggleClass } from './dom';
import type { Part } from './part';

export function createDecayFx(): Part {
  const el = h('div', { class: 'decay-fx', 'aria-hidden': 'true', hidden: true });
  let lastDecay = '';
  let lastOn: boolean | null = null;
  let lastJitter: boolean | null = null;
  let lastStill: boolean | null = null;
  return {
    el,
    update(s) {
      const d = Math.max(0, Math.min(1, s.decay));
      const on = d > 0.05;
      if (on !== lastOn) {
        lastOn = on;
        setHidden(el, !on);
        toggleClass(el, 'decay-on', on);
      }
      const decayStr = d.toFixed(2);
      if (decayStr !== lastDecay) {
        lastDecay = decayStr;
        el.style.setProperty('--decay', decayStr);
      }
      const reduced = s.settings.reducedMotion;
      const jitter = d > 0.5 && !reduced;
      if (jitter !== lastJitter) {
        lastJitter = jitter;
        toggleClass(el, 'decay-jitter', jitter);
      }
      if (reduced !== lastStill) {
        lastStill = reduced;
        toggleClass(el, 'decay-still', reduced);
      }
    },
  };
}
