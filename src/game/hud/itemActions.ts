/**
 * Context actions for one item as small buttons (DROP, SELL, SCRAP, CALIBRATE, REROLL n,
 * SOCKET into frame). Shared by the inventory inspector and the station panels.
 */

import type { Item } from '../../sim/items';
import { ITEM_SLOTS } from '../../sim/items';
import { scrapValue } from '../../sim/items/resale';
import type { StationKind } from '../../sim/level';
import { h } from './dom';
import type { HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

const MAX_CAL = 15;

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
    out.push(
      ui.button(
        `${STR.actions.calibrate} ${item.calibration}/${MAX_CAL}`,
        () => intents.command({ type: 'calibrate', itemId: item.id }),
        {
          key: `${keyPrefix}:cal`,
          title: 'Upgrades do not increase sale or scrap returns.',
          cls: 'btn-small',
          disabled: item.calibration >= MAX_CAL,
        },
      ),
    );
  }
  if (station === 'dubbing') {
    item.affixes.forEach((_, i) => {
      out.push(
        ui.button(
          STR.actions.reroll(i + 1),
          () => intents.command({ type: 'reroll', itemId: item.id, affixIndex: i }),
          { key: `${keyPrefix}:rr${i}`, cls: 'btn-small' },
        ),
      );
    });
  }
  return out;
}

export function actionBar(buttons: HTMLElement[]): HTMLElement {
  return h('div', { class: 'item-actions' }, ...buttons);
}
