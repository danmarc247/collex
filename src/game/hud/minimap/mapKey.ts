/** The atlas and tactical map share a collapsible key. Drawings are built only on first use. */
import { HUD_STATION_KINDS } from '../../contracts';
import { h } from '../dom';
import { glyph, mapGlyphs, stationGlyph } from '../glyphs';
import { stationName } from '../strings';
import './mapKey.css';

export function createMapKey() {
  const list = h('div', { class: 'map-key-list' });
  const el = h('details', { class: 'map-key mono' }, h('summary', { text: 'MAP SYMBOLS' }), list);
  let depth = 0,
    rendered = -1;
  function refresh() {
    if (!el.open || rendered === depth) return;
    const rows = Object.entries(mapGlyphs).map(([name, data]) => h('span', {}, glyph(data, 16), name));
    for (const kind of HUD_STATION_KINDS)
      rows.push(h('span', {}, glyph(stationGlyph(kind), 16), stationName(kind, depth) || 'OUTPOST EXIT'));
    list.replaceChildren(...rows);
    rendered = depth;
  }
  el.addEventListener('toggle', refresh);
  return {
    el,
    update(next: number) {
      if (depth === next) return;
      depth = next;
      refresh();
    },
  };
}
