/** Currency readout, stim counter, place name banner and kill streak counter. */

import { animatePlaceBanner, animateStreakPulse, cancelStreakPulse } from '../../engine/gsapUi';
import { TILESET_META } from '../../shared/tilesets';
import type { HudCurrenciesView } from '../contracts';
import { h, setAttr, setHidden, setText, toggleClass } from './dom';
import type { CurrencyKey } from './icons';
import { currencyIcon } from './icons';
import type { Part } from './part';
import { createRollingText, type RollingText } from './rollingText';
import { STR } from './strings';
import { SILENT_REVEAL } from './wordReveal';

export type CurrenciesViewInput = HudCurrenciesView & {
  readonly onboardingStage?: 0 | 1 | 2 | 3;
  readonly friction?: number;
};

export type CurrenciesPart = Omit<Part, 'update'> & { update(s: CurrenciesViewInput): void };

export function createCurrencies(): CurrenciesPart {
  const keys: CurrencyKey[] = ['scrip', 'tape', 'redactions'];
  const names = { scrip: STR.hud.scrip, tape: STR.hud.tape, redactions: STR.hud.redactions };
  const vals = {} as Record<CurrencyKey, RollingText>;
  const rows = {} as Record<CurrencyKey, HTMLElement>;
  const el = h('div', {
    class: 'currencies',
    'data-hud-region': 'currencies',
    role: 'group',
    'aria-label': 'currencies',
  });
  for (const k of keys) {
    const v = h('span', { class: 'cur-val', text: '0' });
    vals[k] = createRollingText(v);
    const row = h(
      'div',
      { class: `cur cur-${k}`, title: names[k] },
      currencyIcon(k),
      v,
      h('span', { class: 'cur-name', text: names[k] }),
    );
    rows[k] = row;
    el.append(row);
  }
  return {
    el,
    update(s: CurrenciesViewInput) {
      const stage = s.onboardingStage ?? 3;
      setHidden(el, stage === 0);
      for (const k of keys) vals[k].set(Math.floor(s.currencies[k]));
      setHidden(rows.scrip, false);
      setHidden(rows.tape, stage <= 1 && s.currencies.tape <= 0);
      setHidden(rows.redactions, stage < 3 && s.currencies.redactions <= 0 && (s.friction ?? 0) <= 0);
    },
  };
}

const WHITE_MODE_LABELS = Object.values(TILESET_META)
  .filter((meta) => meta.whiteMode)
  .map((meta) => meta.label.toUpperCase());

/** True when the current place renders on a high-key alabaster white floor (e.g. Outpost IV White Annex). */
export function isLightGroundPlace(s: Pick<HudCurrenciesView, 'scene' | 'depth' | 'place'>): boolean {
  if (s.scene === 'hub' && Math.abs(s.depth) % 5 === 3) return true;
  const upper = (s.place ?? '').toUpperCase();
  if (!upper) return false;
  if (upper.includes('WHITE ANNEX') || upper.includes('OUTPOST IV')) return true;
  return WHITE_MODE_LABELS.some((label) => upper === label || upper.includes(label));
}

/** Place name and depth, top-centre; fades in whenever it changes. */
export function createPlace(reveal = SILENT_REVEAL): CurrenciesPart {
  const kicker = h('span', { class: 'place-kicker', hidden: true });
  const sep = h('span', { class: 'place-sep', 'aria-hidden': 'true', hidden: true });
  const title = h('span', { class: 'place-title' });
  const name = h('div', { class: 'place-name' }, kicker, sep, title);
  const depth = h('div', { class: 'place-depth' });
  const el = h('div', { class: 'place', 'data-hud-region': 'place', 'aria-live': 'polite' }, name, depth);
  let last = '';
  return {
    el,
    update(s: HudCurrenciesView) {
      // A hub's depth is its sector, which its name already carries: no depth line there.
      const floor = s.scene === 'hub' ? 0 : s.depth;
      const key = `${s.place}|${floor}`;
      const sepIdx = s.place.indexOf(' // ');
      if (sepIdx > 0) {
        setText(kicker, s.place.slice(0, sepIdx));
        setHidden(kicker, false);
        setText(sep, ' // ');
        setHidden(sep, false);
        setText(title, s.place.slice(sepIdx + 4));
        setAttr(el, 'data-has-kicker', 'true');
      } else {
        setText(kicker, '');
        setHidden(kicker, true);
        setText(sep, '');
        setHidden(sep, true);
        setText(title, s.place);
        setAttr(el, 'data-has-kicker', null);
      }
      setAttr(el, 'data-light-ground', isLightGroundPlace(s) ? 'true' : null);
      setText(depth, floor > 0 ? `${STR.hud.depth} ${floor}` : '');
      setHidden(depth, floor <= 0);
      if (key !== last) {
        last = key;
        el.classList.remove('place-in');
        // Restart the CSS animation + GSAP kinetic tracking reveal.
        void el.offsetWidth;
        el.classList.add('place-in');
        animatePlaceBanner(el);
        reveal.say(title, name);
      }
    },
  };
}

/** Kill streak counter, visible from 3. */
export function createStreak(): CurrenciesPart {
  const num = h('span', { class: 'streak-num', text: '0' });
  const el = h(
    'div',
    { class: 'streak', 'data-hud-region': 'streak', hidden: true },
    h('span', { class: 'streak-label', text: STR.hud.streak }),
    num,
  );
  let prev = 0;
  return {
    el,
    dispose: () => cancelStreakPulse(el),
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
