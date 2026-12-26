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
  let lastStage = -1;
  let lastScrip = Number.NaN;
  let lastTape = Number.NaN;
  let lastRedactions = Number.NaN;
  let lastFrictionPos: boolean | null = null;
  let lastElHidden: boolean | null = null;
  let lastTapeHidden: boolean | null = null;
  let lastRedHidden: boolean | null = null;
  return {
    el,
    update(s: CurrenciesViewInput) {
      const stage = s.onboardingStage ?? 3;
      const scrip = s.currencies.scrip;
      const tape = s.currencies.tape;
      const redactions = s.currencies.redactions;
      const frictionPos = (s.friction ?? 0) > 0;
      if (
        stage === lastStage &&
        scrip === lastScrip &&
        tape === lastTape &&
        redactions === lastRedactions &&
        frictionPos === lastFrictionPos
      ) {
        return;
      }
      const scripChanged = scrip !== lastScrip;
      const tapeChanged = tape !== lastTape;
      const redChanged = redactions !== lastRedactions;
      lastStage = stage;
      lastScrip = scrip;
      lastTape = tape;
      lastRedactions = redactions;
      lastFrictionPos = frictionPos;
      const elHidden = stage === 0;
      if (elHidden !== lastElHidden) {
        lastElHidden = elHidden;
        setHidden(el, elHidden);
      }
      if (scripChanged) vals.scrip.set(Math.floor(scrip));
      if (tapeChanged) vals.tape.set(Math.floor(tape));
      if (redChanged) vals.redactions.set(Math.floor(redactions));
      const tapeHidden = stage <= 1 && tape <= 0;
      if (tapeHidden !== lastTapeHidden) {
        lastTapeHidden = tapeHidden;
        setHidden(rows.tape, tapeHidden);
      }
      const redHidden = stage < 3 && redactions <= 0 && !frictionPos;
      if (redHidden !== lastRedHidden) {
        lastRedHidden = redHidden;
        setHidden(rows.redactions, redHidden);
      }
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
  let lastPlace: string | null = null;
  let lastScene: HudCurrenciesView['scene'] | null = null;
  let lastDepth = Number.NaN;
  return {
    el,
    update(s: HudCurrenciesView) {
      if (s.place === lastPlace && s.scene === lastScene && s.depth === lastDepth) return;
      lastPlace = s.place;
      lastScene = s.scene;
      lastDepth = s.depth;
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
  let initialized = false;
  return {
    el,
    dispose: () => cancelStreakPulse(el),
    update(s: HudCurrenciesView) {
      if (initialized && s.streak === prev) return;
      const grew = s.streak > prev && s.streak >= 3;
      prev = s.streak;
      initialized = true;
      setHidden(el, s.streak < 3);
      setText(num, `x${s.streak}`);
      toggleClass(el, 'streak-hot', s.streak >= 10);
      if (grew) animateStreakPulse(el);
    },
  };
}
