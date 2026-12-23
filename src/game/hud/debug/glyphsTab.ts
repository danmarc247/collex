/** The console loads these drawings with its own bundle so opening the sheet needs no requests. */
import { h } from '../dom';
import { glyph, hotbarGlyphs, mapGlyphs, stations, symbolGlyph } from '../glyphs';
import { buildIcon, ICON_SET } from '../itemIcons';
import type { DebugTabMount } from './types';
import { section } from './ui';
import { wordmark } from './wordmark';
import './glyphs.css';

const items = new Set([
  'pneumatic_shotgun',
  'slurry_shotgun',
  'telephoto_rifle',
  'longlens_rifle',
  'cable_truncheon',
  'steel_toe_treads',
  'prop_brick',
]);
export const mountGlyphsTab: DebugTabMount = () => {
  const sheet = h('div', { class: 'icon-sheet glyph-sheet', 'data-testid': 'glyph-sheet' });
  function add(name: string, key: string, draw: (size: number) => SVGElement) {
    const row = h(
      'div',
      { class: 'icon-sheet-row', 'data-glyph-row': key },
      h('div', { class: 'icon-sheet-name mono', text: name }),
    );
    for (const size of [24, 48, 96]) row.append(draw(size));
    sheet.append(row);
  }
  add('COLLEX // WORDMARK', 'wordmark', wordmark);
  for (const data of [
    symbolGlyph,
    ...Object.values(stations),
    ...Object.values(mapGlyphs),
    ...Object.values(hotbarGlyphs),
  ])
    add(data.key.replace(':', ' // ').toUpperCase(), data.key, (size) => glyph(data, size));
  for (const { data, name } of ICON_SET)
    if (items.has(data.key)) add(name, data.key, (size) => buildIcon(data, size));
  return { el: section(h('h3', { text: 'GLYPHS // 24 · 48 · 96 PX' }), sheet) };
};
