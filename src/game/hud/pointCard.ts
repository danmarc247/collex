/** What a rigged offer holds and what taking it costs. Shown beside the offer, before the player decides. */
import type { ObservedPoint } from '../../sim/observations';
import { h, setHidden } from './dom';
import { itemLines } from './inventory/itemLines';
import { itemSig, tierBadge } from './itemview';
import { createPointMarkerSource } from './minimap/pointMarker';
import type { Part } from './part';
import './pointCard.css';
import { offerPrice, pointText } from '../contracts/pointText';

export function createPointCard(): Part {
  const el = h('section', { class: 'point-card', hidden: true, 'data-testid': 'point-card' });
  const markers = createPointMarkerSource();
  let shown = '';
  const fill = (point: ObservedPoint, training?: number): void => {
    const { item } = point;
    if (!item) return;
    const sig = `${training}|${itemSig(item)}|${point.ambush}|${point.friction}`;
    if (sig === shown) return;
    shown = sig;
    el.replaceChildren(
      h('h3', { class: 'point-card-title', text: pointText.offerTitle }),
      h('p', { class: 'tt-title', text: item.name }),
      tierBadge(item),
      itemLines(item, training),
      h('p', { class: 'point-card-price', text: offerPrice(point) }),
    );
  };
  return {
    el,
    update(s) {
      const point = s.point ?? null;
      markers.update(point);
      const offered = point?.kind === 'offer' && point.near && !point.used && point.item !== null;
      if (offered) fill(point, s.training);
      setHidden(el, !offered);
    },
    dispose: markers.dispose,
  };
}
