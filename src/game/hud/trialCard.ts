/** What the chassis trial asks for right now. Takes the place of the bay readout while a trial runs. */
import { provingTrials as text } from '../contracts/strings/provingTrials';
import { h, setHidden, setText, toggleClass } from './dom';
import type { Part } from './part';
import type { HudState } from './state';
import './trialCard.css';

const PIPS = 4;

export function createTrialCard(): Part {
  const title = h('span', { class: 'trial-title' });
  const room = h('span', { class: 'trial-room', 'data-testid': 'trial-room' });
  const order = h('p', { class: 'trial-order', role: 'status', 'data-testid': 'trial-order' });
  // The countdown changes three times a second; only the order is read out.
  const warning = h('p', { class: 'trial-incoming', 'data-testid': 'trial-incoming' });
  const pips = Array.from({ length: PIPS }, () => h('span', { class: 'trial-pip' }));
  const rounds = h('span', { class: 'trial-rounds', 'data-testid': 'trial-rounds' });
  const progress = h('div', { class: 'trial-progress' }, ...pips, rounds);
  const retry = h('p', { class: 'trial-retry', 'data-testid': 'trial-retry' });
  const el = h(
    'section',
    { class: 'trial-card', hidden: true, 'aria-label': text.title, 'data-testid': 'trial-card' },
    h('header', { class: 'trial-head' }, title, room),
    order,
    warning,
    progress,
    retry,
  );
  let shown: HudState['trial'] | undefined;
  return {
    el,
    update({ trial = null }) {
      if (trial === shown) return;
      shown = trial;
      setHidden(el, !trial || trial.phase === 'off');
      if (!trial || trial.phase === 'off') return;
      const inRoom = trial.phase === 'live' || trial.phase === 'demo' || trial.phase === 'outside';
      const live = trial.phase === 'live';
      el.dataset.phase = trial.phase;
      setText(title, text.card(trial.id));
      setText(room, text.room(trial.room, trial.rooms));
      setHidden(room, trial.phase === 'done' || trial.phase === 'left');
      setText(order, text.order(trial));
      // The line keeps its place, so the card does not jump with every mark.
      setHidden(warning, !inRoom);
      setText(warning, trial.incoming ? text.incoming(trial.incoming) : '\u00a0');
      warning.dataset.count = String(trial.incoming);
      setHidden(progress, !live);
      pips.forEach((pip, i) => {
        setHidden(pip, i >= trial.roundsNeeded);
        toggleClass(pip, 'is-done', i < trial.rounds);
      });
      setText(
        rounds,
        trial.beat === 'hold' ? text.held(trial.held) : text.rounds(trial.rounds, trial.roundsNeeded),
      );
      setHidden(retry, !live || trial.retries === 0);
      setText(retry, text.retry(trial.retries));
    },
  };
}
