/** Small controls hint strip along the bottom edge. */
import { h } from './dom';
import type { Part } from './part';
import { STR } from './strings';

export function createHints(): Part {
  const el = h('div', { class: 'hints', 'aria-hidden': 'true' });
  for (const t of STR.hud.controlsStrip) el.append(h('span', { class: 'hint', text: t }));
  return { el, update() {} };
}
