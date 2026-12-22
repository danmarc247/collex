/**
 * Sector IV Collapse blackout & `[START NEW TAKE]` resolution overlay (Design Bible Section 9).
 * Absolute #000000 blackness for 11 full seconds; on frame 11.01, a single blinking prompt.
 */
import { h, setAttr, setHidden } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';

export function createCollapseOverlay(intents: HudIntents): Part {
  const btn = h('button', {
    type: 'button',
    class: 'collapse-prompt',
    'data-testid': 'collapse-new-take',
    text: '[START NEW TAKE]',
    hidden: true,
  });
  btn.addEventListener('click', () => intents.newTake?.());
  const el = h('div', { class: 'collapse-blackout', 'data-testid': 'collapse-overlay', hidden: true }, btn);

  return {
    el,
    update(s: HudState) {
      const mode = s.collapsePhase ?? 'idle';
      setAttr(el, 'data-phase', mode);
      const showBlack = mode === 'hold' || mode === 'prompt';
      setHidden(el, !showBlack);
      setHidden(btn, mode !== 'prompt');
    },
  };
}
