import { h } from '../dom';
import type { Ui } from '../ui';

export function createCredits(ui: Ui, back: () => void) {
  const close = ui.button('BACK TO ROSTER', back, { testid: 'credits-back', sound: 'close' });
  const el = h(
    'section',
    { class: 'title-credits', 'data-testid': 'credits-panel', 'aria-label': 'Credits' },
    h('h2', { text: 'CREDITS' }),
    h('p', { text: 'COLLEX  /  The Legend to Come' }),
    h('p', { text: 'Game design and development · Collex contributors' }),
    h('p', { text: 'Rendering · Three.js   /   Simulation · Koota' }),
    h('p', { text: 'Story · ink and inkjs   /   Sound · ZzFX and Tone.js' }),
    h('p', { text: 'Type · Noto Sans   /   Code · AGPL-3.0' }),
    close,
  );
  return { el, close };
}
