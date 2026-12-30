/** The offer at every gate after 15 clears: one of three operators stays on the line for the next replay. */
import { partners as text } from '../../contracts/strings/partners';
import { h } from '../dom';
import type { HudState } from '../state';
import { type StationCtx, section } from './common';

/** Changes when the section has to be built again. */
export const partnerSignature = ({ partner }: Pick<HudState, 'partner'>): string => {
  const desk = partner?.desk;
  return desk ? `${desk.chosen}.${desk.boundTo}.${desk.rows.map((row) => row.runs)}` : '';
};

export function buildPartnerPick({ s, ui, intents }: StationCtx): HTMLElement[] {
  const desk = s.partner?.desk;
  if (!desk) return [];
  const list = h('ul', { class: 'rows', 'data-testid': 'partner-list' });
  for (const { id, runs, rank } of desk.rows) {
    const chosen = desk.chosen === id;
    const status = desk.boundTo ? text.bound(desk.boundTo) : text.waits;
    const verb = chosen ? text.dismiss : text.ask;
    list.append(
      h(
        'li',
        { class: 'row', 'data-partner': id },
        h(
          'div',
          { class: 'row-main' },
          h('span', { class: 'row-name', text: text.names[id] }),
          h('span', { class: 'row-extra', text: text.offers[id] }),
          h('span', { class: 'row-extra muted', text: text.trained(runs, rank, desk.highestRank) }),
          chosen ? h('span', { class: 'row-extra', 'data-partner-status': '', text: `✓ ${status}` }) : null,
        ),
        ui.button(verb, () => intents.command({ type: 'choose_partner', operator: chosen ? null : id }), {
          key: `partner:${id}`,
          testid: `partner-${id}`,
          label: `${verb} ${text.names[id]}`,
          sound: 'click',
        }),
      ),
    );
  }
  return [section(text.title, h('p', { class: 'muted', text: text.terms }), list)];
}
