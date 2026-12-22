/** Says during the last fight that refusing skips the Pale Sovereign and its rewards. */
import { h, setHidden, setText } from '../hud/dom';
import type { HudSlotWidget } from '../hud/slotRegistry';
import type { HudState } from '../hud/state';
import './refusalNotice.css';
import { markFinaleStage } from './stageHud';

export function createRefusalNotice(): HudSlotWidget<HudState> {
  const text = h('p', { role: 'status', 'data-testid': 'refusal-text' });
  // Outside the live region: a screen reader would otherwise read the notice again every second.
  const hint = h('p', { class: 'refusal-notice-hint', 'data-testid': 'refusal-hint' });
  const el = h(
    'section',
    { class: 'refusal-notice', 'data-testid': 'refusal-notice', hidden: true },
    text,
    hint,
  );
  return {
    id: 'finale.refusal-notice',
    slot: 'tc',
    order: 100,
    el,
    update(s) {
      markFinaleStage(el, s);
      const view = s.flow === 'playing' ? (s.refusalNotice ?? null) : null;
      setHidden(el, !view);
      setText(text, view?.text ?? '');
      setText(hint, view?.hint ?? '');
    },
    dispose: () => el.remove(),
  };
}
