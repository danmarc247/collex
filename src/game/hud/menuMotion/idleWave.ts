/** The one quiet sign of life of a panel: a thin trace that drifts by, like a level meter without a signal. */
import './idleWave.css';
import { h } from '../dom';

const NS = 'http://www.w3.org/2000/svg';
const PERIOD = 120;

/** Two periods side by side, so that one period of drift has no seam. */
function trace(): string {
  let d = 'M0 8';
  for (let x = 2; x <= PERIOD * 2; x += 2) {
    const t = (x / PERIOD) * Math.PI * 2;
    const y = 8 + Math.sin(t * 5) * (1.4 + 3.6 * Math.sin(t) ** 2) * Math.cos(t * 2);
    d += `L${x} ${y.toFixed(1)}`;
  }
  return d;
}

export function idleWave(): HTMLElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${PERIOD * 2} 16`);
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', trace());
  svg.append(path);
  const strip = h('span', { class: 'mm-wave-strip' });
  strip.append(svg);
  return h('span', { class: 'mm-wave', 'aria-hidden': 'true' }, strip);
}
