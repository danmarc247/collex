/**
 * Sector IV Collapse blackout & `[START NEW TAKE]` resolution overlay (Design Bible Section 9).
 * Absolute #000000 blackness for 11 full seconds; on frame 11.01, a single blinking prompt.
 */
import './refusal.css';
import { h, setAttr, setHidden, setText } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';
import { FINALE_VITALS } from './strings';

// Replace the arena readout from left to right. No flashes, random values or frame timers.
const readout = `${FINALE_VITALS.health}   ${FINALE_VITALS.energy}`;
function unravel(step: number): string {
  const count = Math.ceil((readout.length * (step + 1)) / 120);
  return Array.from(readout, (char, index) =>
    index >= count || char === ' ' ? char : (char.charCodeAt(0) % 16).toString(16).toUpperCase(),
  ).join('');
}

export function createCollapseOverlay(intents: HudIntents): Part {
  const btn = h('button', {
    type: 'button',
    class: 'collapse-prompt',
    'data-testid': 'collapse-new-take',
    text: '[START NEW TAKE]',
    hidden: true,
  });
  btn.addEventListener('click', () => intents.newTake?.());
  const text = h('div', { class: 'refusal-text', 'aria-hidden': 'true', hidden: true });
  const el = h(
    'div',
    { class: 'collapse-blackout', 'data-testid': 'collapse-overlay', hidden: true },
    btn,
    text,
  );

  let prevMode = 'idle';
  return {
    el,
    update(s: HudState) {
      const mode = s.collapsePhase ?? 'idle';
      setAttr(el, 'data-phase', mode);
      const transition = mode === 'hex' || mode === 'cursor';
      setHidden(text, !transition);
      if (transition)
        setText(
          text,
          mode === 'cursor' ? '>' : unravel(s.settings.reducedMotion ? 119 : (s.refusalStep ?? 0)),
        );
      const showBlack = transition || mode === 'hold' || mode === 'prompt';
      setHidden(el, !showBlack);
      setHidden(btn, mode !== 'prompt');
      if (mode === 'prompt' && prevMode !== 'prompt' && typeof btn.focus === 'function') {
        btn.focus({ preventScroll: true });
      }
      prevMode = mode;
    },
  };
}
