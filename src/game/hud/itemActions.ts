/**
 * Context actions for one item as small buttons (DROP, SELL, SCRAP, CALIBRATE, REROLL n,
 * SOCKET into frame). Shared by the inventory inspector and the station panels.
 */

import { isCalibratableItem } from '../../sim/economy/outpost';
import type { Item } from '../../sim/items';
import { ITEM_SLOTS, MAX_CALIBRATION } from '../../sim/items';
import { scrapValue } from '../../sim/items/resale';
import type { StationKind } from '../../sim/level';
import { h } from './dom';
import { calibrateOffer, costText, type Offer, offerText, rerollOffer } from './prices';
import { returnsNote } from './returnsNote';
import type { HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

const MAX_CAL = MAX_CALIBRATION;

export function isGem(item: Item): boolean {
  return item.kind === 'lens' || item.kind === 'cue';
}

/** Frames the player owns: equipped or in the bag, with sockets. */
export function ownedFrames(s: HudState): Item[] {
  const out: Item[] = [];
  for (const slot of ITEM_SLOTS) {
    const it = s.equipped[slot];
    if (it?.sockets) out.push(it);
  }
  for (const it of s.items) if (it.sockets) out.push(it);
  return out;
}

/** Price and refusal of a small button, for the inspector where no price tag stands beside it. */
function offerOpts(name: string, o: Offer) {
  return {
    disabled: o.blocked !== null,
    label: [name, costText(o.cost), o.blocked].filter(Boolean).join(', '),
    title: o.blocked ?? costText(o.cost),
  };
}

/** Line after the buttons: what the station's action costs, or why it is refused. */
function offerNote(o: Offer): HTMLElement {
  return h('span', { class: 'row-extra', 'data-testid': 'item-action-price', text: offerText(o) });
}

export interface ActionCtx {
  ui: Ui;
  intents: HudIntents;
  s: HudState;
}

/** Buttons for `item` given the open station. `keyPrefix` keeps focus keys unique. */
export function itemActionButtons(
  c: ActionCtx,
  item: Item,
  keyPrefix: string,
  equippedSlot = false,
): HTMLElement[] {
  const { ui, intents, s } = c;
  const out: HTMLElement[] = [];
  const station: StationKind | null = s.openStation;
  if (!equippedSlot) {
    out.push(
      ui.button(STR.actions.drop, () => intents.command({ type: 'drop', itemId: item.id }), {
        key: `${keyPrefix}:drop`,
        cls: 'btn-small',
      }),
    );
  }
  if (!equippedSlot && station === 'merchant') {
    out.push(
      ui.button(
        `${STR.actions.sell} ${item.value}`,
        () => intents.command({ type: 'sell', itemId: item.id }),
        { key: `${keyPrefix}:sell`, cls: 'btn-small' },
      ),
    );
  }
  if (!equippedSlot && isGem(item)) {
    for (const f of ownedFrames(s)) {
      out.push(
        ui.button(
          STR.actions.socket(f.name),
          () => intents.command({ type: 'socket', frameId: f.id, gemId: item.id }),
          { key: `${keyPrefix}:sock${f.id}`, cls: 'btn-small' },
        ),
      );
    }
  }
  if (!equippedSlot && station === 'proptable') {
    out.push(
      ui.button(
        `${STR.actions.scrap} +${scrapValue(item)}`,
        () => intents.command({ type: 'scrap', itemId: item.id }),
        {
          key: `${keyPrefix}:scrap`,
          cls: 'btn-small',
        },
      ),
    );
    // The benches of Outposts III to V already show calibration for the picked item.
    if (!s.outpostServices && isCalibratableItem(item)) {
      const o = calibrateOffer(s, item);
      const text = `${STR.actions.calibrate} ${item.calibration}/${MAX_CAL}`;
      const opts = offerOpts(text, o);
      out.push(
        ui.button(text, () => intents.command({ type: 'calibrate', itemId: item.id }), {
          key: `${keyPrefix}:cal`,
          cls: 'btn-small',
          ...opts,
        }),
        offerNote(o),
        returnsNote(item),
      );
    }
  }
  if (station === 'dubbing' && isCalibratableItem(item) && item.affixes.length > 0) {
    const o = rerollOffer(s, item);
    item.affixes.forEach((_, i) => {
      out.push(
        ui.button(
          STR.actions.reroll(i + 1),
          () => intents.command({ type: 'reroll', itemId: item.id, affixIndex: i }),
          { key: `${keyPrefix}:rr${i}`, cls: 'btn-small', ...offerOpts(STR.actions.reroll(i + 1), o) },
        ),
      );
    });
    out.push(offerNote(o));
  }
  return out;
}

export function actionBar(buttons: HTMLElement[]): HTMLElement {
  return h('div', { class: 'item-actions' }, ...buttons);
}
