/**
 * The replay board, on top of every gate panel once all 15 Zones are cleared: an ordinary replay first,
 * then three optional contracts, then the Zone they are for.
 */

import type { BoardOffer, BoardZone, ReplayBoardState } from '../../contracts/replayBoard';
import { replayBoard as text } from '../../contracts/strings/replayBoard';
import { h } from '../dom';
import { type StationCtx, section } from './common';
import './replayBoard.css';

const line = (cls: string, words: string): HTMLElement =>
  h('span', { class: `board-line ${cls}`, text: words });

/** The picked Zone, or the suggested one. */
export function boardZone(board: ReplayBoardState, picked: string | null | undefined): BoardZone | undefined {
  const find = (id: string | null | undefined) => board.zones.find((zone) => zone.id === id);
  return find(picked) ?? find(board.suggestedZoneId);
}

function replayButton({ ui, intents }: StationCtx, zone: BoardZone): HTMLElement {
  const words = zone.running ? text.goOn(zone.label, zone.nextFloor) : text.replay(zone.label, zone.floors);
  const button = ui.button(words, () => intents.command({ type: 'deploy_zone', zoneId: zone.id }), {
    key: 'gate:replay',
    testid: 'board-replay',
    cls: 'btn-big',
  });
  button.append(line('board-soft', zone.running ? text.underWay(zone.signed) : text.ordinary));
  return button;
}

function contractButton({ ui, intents }: StationCtx, zone: BoardZone, offer: BoardOffer, i: number) {
  const button = ui.button(
    text.contract(offer),
    () => intents.command({ type: 'deploy_zone', zoneId: zone.id, contract: offer.id }),
    { key: `gate:contract:${i}`, testid: `board-contract-${i}` },
  );
  button.dataset.contract = offer.id;
  button.append(line('board-threat', text.threat(offer)), line('board-reward', text.reward(offer)));
  if (offer.clears > 0) button.append(line('board-soft', text.stamped(offer.clears)));
  return button;
}

function zonePicker({ ui, local, refresh }: StationCtx, board: ReplayBoardState, shown: BoardZone) {
  const grid = h('div', { class: 'board-zones', role: 'group', 'aria-label': text.pick });
  for (const zone of board.zones) {
    const on = zone.id === shown.id;
    const button = ui.button(
      zone.label,
      () => {
        local.replayZoneId = zone.id;
        const panel = grid.closest('.dlg-body');
        refresh();
        // The choices are above the list: go there, so that one more press starts.
        panel?.querySelector<HTMLElement>('[data-key="gate:replay"]')?.focus();
      },
      {
        key: `gate:pick:${zone.id}`,
        testid: `board-zone-${zone.id}`,
        cls: `btn-small${on ? ' btn-on' : ''}`,
        label: text.pickLabel(zone.label),
      },
    );
    button.setAttribute('aria-pressed', String(on));
    grid.append(button);
  }
  return grid;
}

/** Empty until the campaign is cleared, so both gate panels can spread it in front of their sections. */
export function buildReplayBoard(c: StationCtx): HTMLElement[] {
  const board = c.s.replayBoard;
  const zone = board && boardZone(board, c.local.replayZoneId);
  if (!zone) return [];
  const { stamps, total, pairs } = board.record;
  const list = h('div', { class: 'gate board', 'data-testid': 'replay-board' }, replayButton(c, zone));
  if (!zone.running) list.append(...zone.offers.map((offer, i) => contractButton(c, zone, offer, i)));
  list.append(
    h('p', { class: 'best-depth', text: text.terms }),
    h('p', { class: 'best-depth', 'data-testid': 'board-record', text: text.record(stamps, total, pairs) }),
  );
  return [section(text.title, list), section(text.pick, zonePicker(c, board, zone))];
}
