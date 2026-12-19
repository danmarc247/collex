/**
 * Debug tab: ITEM ICONS review sheet (change item-icons). Every icon of the set with its item
 * name at 24, 48 and 96 px on pure black, so the set can be judged as a whole. Read-only.
 */
import { h } from '../dom';
import { buildIcon, ICON_SET } from '../itemIcons';
import type { DebugTabMount } from './types';
import { section } from './ui';

export const mountItemIconsTab: DebugTabMount = () => {
  const sheet = h('div', { class: 'icon-sheet', 'data-testid': 'icon-sheet' });
  for (const { name, data } of ICON_SET) {
    const row = h(
      'div',
      { class: 'icon-sheet-row', 'data-icon-row': data.key },
      h(
        'div',
        { class: 'icon-sheet-name mono' },
        name,
        h('span', { class: 'icon-sheet-key', text: data.key }),
      ),
    );
    for (const size of [24, 48, 96]) row.append(buildIcon(data, size));
    sheet.append(row);
  }
  return {
    el: section(h('h3', { text: `ITEM ICONS // ${ICON_SET.length} DRAWINGS // 24 · 48 · 96 PX` }), sheet),
  };
};
