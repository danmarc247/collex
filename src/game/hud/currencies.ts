/** Currency readout, stim counter, place name banner and kill streak counter. */

import { animatePlaceBanner, animateStreakPulse } from '../../engine/gsapUi';
import type { HudCurrenciesView } from '../contracts';
import { h, setHidden, setText, toggleClass } from './dom';
import type { CurrencyKey } from './icons';
import { currencyIcon } from './icons';
import type { Part } from './part';
import { STR } from './strings';

export type CurrenciesPart = Omit<Part, 'update'> & { update(s: HudCurrenciesView): void };

export function createCurrencies(): CurrenciesPart {
  const keys: CurrencyKey[] = ['scrip', 'tape', 'redactions'];
  const names = { scrip: STR.hud.scrip, tape: STR.hud.tape, redactions: STR.hud.redactions };
  const vals = {} as Record<CurrencyKey, HTMLElement>;
  const el = h('div', { class: 'currencies', role: 'group', 'aria-label': 'currencies' });
  for (const k of keys) {
    const v = h('span', { class: 'cur-val', text: '0' });
    vals[k] = v;
    const row = h(
      'div',
      { class: `cur cur-${k}`, title: names[k] },
      currencyIcon(k),
      v,
      h('span', { class: 'cur-name', text: names[k] }),
    );
    el.append(row);
  }
  return {
    el,
    update(s: HudCurrenciesView) {
      for (const k of keys) setText(vals[k], String(Math.floor(s.currencies[k])));
    },
  };
}

export function createStims(): CurrenciesPart {
  const num = h('span', { class: 'stim-num', text: '0' });
  const el = h(
    'div',
    { class: 'stims', 'data-testid': 'hud-stims' },
    h('span', { class: 'stim-label', text: STR.hud.stims }),
    num,
    h('span', { class: 'key-hint', text: STR.hud.stimKey }),
  );
  return { el, update: (s: HudCurrenciesView) => setText(num, String(s.stims)) };
}

/** Place name and depth, top-centre; fades in whenever it changes. */
export function createPlace(): CurrenciesPart {
  const name = h('div', { class: 'place-name' });
  const depth = h('div', { class: 'place-depth' });
  const el = h('div', { class: 'place', 'aria-live': 'polite' }, name, depth);
  let last = '';
  return {
    el,
    update(s: HudCurrenciesView) {
      // A hub's depth is its sector, which its name already carries: no depth line there.
      const floor = s.scene === 'hub' ? 0 : s.depth;
      const key = `${s.place}|${floor}`;
      setText(name, s.place);
      setText(depth, floor > 0 ? `${STR.hud.depth} ${floor}` : '');
      setHidden(depth, floor <= 0);
      if (key !== last) {
        last = key;
        el.classList.remove('place-in');
        // Restart the CSS animation + GSAP kinetic tracking reveal.
        void el.offsetWidth;
        el.classList.add('place-in');
        animatePlaceBanner(el);
      }
    },
  };
}

/** Kill streak counter, visible from 3. */
export function createStreak(): CurrenciesPart {
  const num = h('span', { class: 'streak-num', text: '0' });
  const el = h(
    'div',
    { class: 'streak', hidden: true },
    h('span', { class: 'streak-label', text: STR.hud.streak }),
    num,
  );
  let prev = 0;
  return {
    el,
    update(s: HudCurrenciesView) {
      setHidden(el, s.streak < 3);
      setText(num, `x${s.streak}`);
      if (s.streak !== prev) {
        const grew = s.streak > prev && s.streak >= 3;
        prev = s.streak;
        toggleClass(el, 'streak-hot', s.streak >= 10);
        if (grew) animateStreakPulse(el);
      }
    },
  };
}
