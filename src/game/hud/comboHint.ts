/**
 * Teaches the first combination once. It goes when the combination works or its time is up, and earlier
 * with the button or with the pause menu, which keyboard and gamepad open. Spec: tactical-combat.
 */
import { connectedPad } from '../../engine/controlCapture';
import type { ActionName } from '../../engine/input';
import { comboHint as TEXT } from '../contracts/strings/comboHint';
import { h, setHidden, setText } from './dom';
import { type KeyHints, keyHints } from './keyHints';
import type { Part } from './part';
import type { HudState } from './state';
import './comboHint.css';

const KEYS: readonly ActionName[] = ['skill1', 'skill2', 'skill3', 'skill4'];
/** The chords of the four keys on a pad; they cannot be rebound (`engine/input.ts`). */
const CHORDS = ['LB+X', 'LB+Y', 'LB+B', 'LB+A'];

function printed(keys: KeyHints, slot: number, pad: boolean): string {
  const action = KEYS[slot];
  const key = action ? keys.of(action) : '';
  return [key, pad ? CHORDS[slot] : ''].filter(Boolean).join(' / ');
}

export function createComboHint(): Part {
  const text = h('p', { class: 'combo-hint-text', role: 'status', 'data-testid': 'combo-hint-text' });
  const why = h('p', { class: 'combo-hint-why', text: TEXT.why });
  const close = h('button', {
    type: 'button',
    class: 'combo-hint-close',
    'data-testid': 'combo-hint-close',
    text: TEXT.close,
  });
  const el = h(
    'section',
    { class: 'combo-hint', hidden: true, 'aria-label': TEXT.label, 'data-testid': 'combo-hint' },
    h('div', {}, text, why),
    close,
  );
  let last: HudState['comboHint'] = null;
  let closed = false;
  let keys: KeyHints | null = null;
  close.addEventListener('click', () => {
    closed = true;
    setHidden(el, true);
  });
  return {
    el,
    update(s) {
      const hint = s.comboHint ?? null;
      if (!hint) closed = false;
      else if (s.flow === 'paused') closed = true;
      const now = keyHints(s.settings);
      const changed = hint !== last || now !== keys;
      last = hint;
      keys = now;
      setHidden(el, !hint || closed);
      if (!hint || closed || !changed) return;
      const missing = { poison: hint.poisonSlot < 0, burn: hint.burnSlot < 0 };
      const pad = connectedPad() !== undefined;
      setText(
        text,
        missing.poison || missing.burn
          ? TEXT.noKey(missing, now.of('skills'))
          : TEXT.inOrder([printed(now, hint.poisonSlot, pad), printed(now, hint.burnSlot, pad)]),
      );
    },
  };
}
