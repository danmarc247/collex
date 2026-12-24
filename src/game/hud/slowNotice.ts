/**
 * Asks whether to lower the graphics quality of a slow game. The strip appears while the game goes on
 * and takes a click; the same question waits in the pause menu, where keyboard and controller reach it.
 */
import './slowNotice.css';
import { h, setHidden, setText } from './dom';
import type { HudSlotWidget } from './slotRegistry';
import type { HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

export interface SlowNotice {
  widget: HudSlotWidget<HudState>;
  /** The question inside the pause menu. */
  menuEl: HTMLElement;
}

export function createSlowNotice(ui: Ui, intents: Pick<HudIntents, 'settings' | 'restart'>): SlowNotice {
  const text = STR.slowGame;
  let offer: HudState['slowGame'];
  let answered = false;

  function form(place: 'play' | 'pause') {
    const question = h('p', { role: 'status', 'data-testid': `slow-notice-text-${place}` });
    const answer = (act: () => void) => () => {
      answered = true;
      show(null);
      act();
    };
    const button = (name: string, label: string, act: () => void) =>
      ui.button(label, answer(act), {
        key: `slow:${place}:${name}`,
        testid: `slow-notice-${name}-${place}`,
        cls: 'btn-small',
      });
    const lower = button('lower', text.lower, () => {
      if (!offer?.lower) return;
      intents.settings({ quality: offer.lower });
      intents.restart?.();
    });
    const later = button('later', text.later, () => {});
    const el = h(
      'section',
      { class: 'slow-notice', 'aria-label': text.label, 'data-testid': `slow-notice-${place}`, hidden: true },
      question,
      h('div', { class: 'slow-notice-buttons' }, lower, later),
      place === 'play' && h('p', { class: 'slow-notice-hint', text: text.hint }),
    );
    return {
      el,
      update(shown: boolean) {
        setHidden(el, !shown);
        if (!shown || !offer) return;
        setText(question, offer.lower ? text.offer(text.tiers[offer.lower]) : text.lowest);
        setHidden(lower, !offer.lower);
        setText(later, offer.lower ? text.later : text.close);
      },
    };
  }

  const play = form('play');
  const pause = form('pause');
  function show(flow: HudState['flow'] | null) {
    play.update(flow === 'playing');
    pause.update(flow === 'paused');
  }

  return {
    menuEl: pause.el,
    widget: {
      id: 'play.slow-notice',
      slot: 'tc',
      order: 90,
      el: play.el,
      update(s) {
        offer = s.slowGame;
        show(offer && !answered ? s.flow : null);
      },
      dispose: () => pause.el.remove(),
    },
  };
}
