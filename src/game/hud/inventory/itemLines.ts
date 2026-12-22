/** The text lines of an item, each affix with the lowest and highest value it can roll. */

import type { Item } from '../../../sim/items';
import { describeItem } from '../../../sim/items/index';
import { affixRange } from '../character/characterMath';
import { h } from '../dom';
import { fmtNum } from '../strings';

export function itemLines(item: Item): HTMLElement {
  const { lines, affixesFrom } = describeItem(item);
  const ul = h('ul', { class: 'tt-lines' });
  lines.forEach((text, i) => {
    const li = h('li', { text });
    const affix = item.affixes[i - affixesFrom];
    if (affix) {
      const range = affixRange(affix, item.level);
      if (range.known) {
        const shown = `${fmtNum(range.min)}–${fmtNum(range.max)}`;
        li.append(h('span', { class: 'tt-range', 'data-affix-range': affix.id, text: ` [${shown}]` }));
      }
    }
    ul.append(li);
  });
  return ul;
}
