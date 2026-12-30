import { SOURCE_URL } from '../../contracts/strings/menus';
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
    h('p', {
      text: 'Wall prints & loops (AI-generated / model-made) · Ming Image 0.2, LTX-2.5 and MiniMax H3',
    }),
    h('p', { text: 'Type · Noto Sans' }),
    // AGPL-3.0, section 13: whoever plays over a network is offered the source.
    h(
      'p',
      { text: 'Code · AGPL-3.0   /   ' },
      h('a', {
        href: SOURCE_URL,
        target: '_blank',
        rel: 'noopener',
        'data-testid': 'source-link',
        text: 'Source code',
      }),
    ),
    close,
  );
  return { el, close };
}
