/** Shared pieces of the station panels: context type, item rows, stock rows, greeting. */
import type { Item } from '../../../sim/items/types';
import type { StationKind } from '../../../sim/level/schema';
import type { StockEntry } from '../../../sim/traits';
import { h } from '../dom';
import { currencyIcon } from '../icons';
import { itemIcon } from '../itemIcons';
import { tierBadge } from '../itemview';
import type { HudIntents, HudState } from '../state';
import { STR, stationGreeting } from '../strings';
import type { Ui } from '../ui';

/** Local selections of the panels (frame, gem, item to dub). */
export interface StationLocal {
  frameId: number | null;
  gemId: number | null;
  dubId: number | null;
}

export interface StationCtx {
  ui: Ui;
  intents: HudIntents;
  s: HudState;
  local: StationLocal;
  /** Rebuild the panel after a local selection changed. */
  refresh(): void;
}

export function canAfford(
  s: HudState,
  entry: { price: number; currency: 'scrip' | 'tape' | 'redactions' },
): boolean {
  return s.currencies[entry.currency] >= entry.price;
}

export function priceTag(price: number, currency: 'scrip' | 'tape' | 'redactions'): HTMLElement {
  return h(
    'span',
    { class: `price cur-${currency}`, title: STR.costs[currency] },
    currencyIcon(currency),
    h('span', { text: String(price) }),
    h('span', { class: 'price-name', text: STR.costs[currency] }),
  );
}

/** One item line: tier badge, name, up to two detail lines, buttons on the right. */
export function itemRow(item: Item, buttons: HTMLElement[], extra?: HTMLElement | string): HTMLElement {
  const row = h('li', { class: 'row', 'data-item-id': item.id });
  const main = h(
    'div',
    { class: 'row-main' },
    h('span', { class: 'row-name', text: item.name }),
    tierBadge(item),
  );
  if (extra) main.append(typeof extra === 'string' ? h('span', { class: 'row-extra', text: extra }) : extra);
  row.append(
    h('div', { class: 'row-lead' }, itemIcon(item, 24), main),
    h('div', { class: 'row-actions' }, ...buttons),
  );
  return row;
}

/** Stock list with BUY buttons: buy command for (station, index). */
export function stockList(c: StationCtx, station: StationKind, entries: readonly StockEntry[]): HTMLElement {
  const ul = h('ul', { class: 'rows', 'aria-label': 'stock' });
  entries.forEach((e, index) => {
    const ok = canAfford(c.s, e);
    const buy = c.ui.button(STR.actions.buy, () => c.intents.command({ type: 'buy', station, index }), {
      key: `buy:${station}:${index}`,
      testid: `buy-${station}-${index}`,
      disabled: !ok,
      label: `${STR.actions.buy} ${e.item.name}`,
    });
    ul.append(itemRow(e.item, [priceTag(e.price, e.currency), buy]));
  });
  return ul;
}

/** Newest bark from this vendor, else the default greeting for the active hub depth. */
export function greetingFor(s: HudState, station: StationKind): string {
  const key = STR.speakerKeys[station];
  const altKeys = s.depth === 1 ? STR.outpost2SpeakerKeys[station] : [key];
  let best: { id: number; line: string } | null = null;
  for (const b of s.barks) {
    const lower = b.speaker.toLowerCase();
    if (!altKeys.some((k) => lower.includes(k))) continue;
    if (!best || b.id > best.id) best = { id: b.id, line: b.line };
  }
  return best ? best.line : stationGreeting(station, s.depth);
}

export function section(title: string, ...children: (Node | null)[]): HTMLElement {
  const el = h('section', { class: 'st-section' }, h('h3', { text: title }));
  for (const c of children) if (c) el.append(c);
  return el;
}
