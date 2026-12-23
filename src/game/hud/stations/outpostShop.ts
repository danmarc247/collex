/** The shop of Outposts III to V: standing, restock and the goods of the catalogue. */
import type { OutpostServices } from '../../contracts/outpostServices';
import { h } from '../dom';
import { outpostOffer, restockOffer } from '../prices';
import { STR } from '../strings';
import { itemRow, offerButton, priceTags, refusalLine, type StationCtx, section } from './common';
import { serviceRow } from './outpostRows';

const T = STR.outposts;

export function buildOutpostShop(c: StationCtx): HTMLElement[] {
  const at = c.s.outpostServices;
  if (!at) return [];
  const { hubId } = at;
  const title = T.shop[hubId];
  const standing = serviceRow(
    c,
    {
      id: 'restock',
      name: T.standing(at.standingTier),
      note: T.points(at.standingPoints, at.nextStandingAt),
      button: T.restock,
      offer: restockOffer(c.s, at.restockPrice),
      onClick: () => c.intents.command({ type: 'outpost_restock', hubId }),
    },
    'div',
  );
  const list = h('ul', { class: 'rows', 'aria-label': title });
  for (const goods of at.offers) {
    const o = outpostOffer(c.s, at, goods);
    const text = goods.sold ? T.sold : STR.actions.buy;
    const buy = offerButton(
      c,
      text,
      o,
      () => c.intents.command({ type: 'outpost_buy', hubId, offerIndex: goods.index }),
      {
        key: `outpost:buy:${goods.index}`,
        testid: `outpost-buy-${goods.index}`,
        label: `${text} ${goods.item.name}`,
      },
    );
    list.append(itemRow(goods.item, [...priceTags(o.cost), buy], refusalLine(o) ?? undefined));
  }
  return [section(title, standing, list)];
}

/** Changes whenever the shop or the bench has to be drawn again. */
export function outpostSignature(at: OutpostServices | null | undefined, friction: number): string {
  if (!at) return '';
  const offers = at.offers.map((o) => `${o.offerId}${o.sold ? 's' : ''}${o.unlocked ? 'u' : ''}${o.price}`);
  return [at.hubId, at.standingPoints, at.restockPrice, friction, ...offers].join('.');
}
