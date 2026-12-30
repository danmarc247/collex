/** The chassis trial at the console of Outpost-04: what it is, who has passed, start and leave. */
import { TRIAL_IDS } from '../../../sim/world/provingTrials.data';
import { provingTrials as text } from '../../contracts/strings/provingTrials';
import { h } from '../dom';
import type { HudState } from '../state';
import { type StationCtx, section } from './common';

const runs = (phase: NonNullable<HudState['trial']>['phase']) =>
  phase !== 'off' && phase !== 'done' && phase !== 'left';

/** Changes when the section has to be built again. */
export const trialSignature = ({ trial }: Pick<HudState, 'trial'>): string =>
  trial ? `${trial.id}.${runs(trial.phase)}.${trial.finished.join()}` : '';

export function buildTrial({ s, ui, intents }: StationCtx): HTMLElement[] {
  const { trial } = s;
  if (!trial) return [];
  const running = runs(trial.phase);
  const list = h('ul', { class: 'rows', 'data-testid': 'trial-list' });
  for (const id of TRIAL_IDS) {
    const passed = trial.finished.includes(id);
    const row = h(
      'li',
      { class: 'row', 'data-trial': id },
      h(
        'div',
        { class: 'row-main' },
        h('span', { class: 'row-name', text: text.names[id] }),
        h('span', { class: 'row-extra', text: passed ? `✓ ${text.passed}` : text.open }),
        id === trial.id ? h('p', { class: 'muted', text: text.teaches[id] }) : null,
      ),
    );
    if (id === trial.id)
      row.append(
        ui.button(
          running ? text.leave : passed ? text.again : text.start,
          () => {
            intents.command({ type: 'proving_trial', action: running ? 'leave' : 'start' });
            // The bay is a few steps away: starting closes the panel so the hero can walk there.
            if (!running) intents.openStation(null);
          },
          { key: 'proving:trial', testid: 'trial-toggle', sound: 'click' },
        ),
      );
    list.append(row);
  }
  return [section(text.title, h('p', { class: 'muted', text: text.terms }), list)];
}
