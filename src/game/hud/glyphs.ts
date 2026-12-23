/** Shared line drawings for the HUD, map painters and debug sheet. */
import type { StationKind } from '../../shared/worldVocab';
import { buildIcon, type IconData } from './itemIcons';

function line(key: string, d: string, dashed = false): IconData {
  return { key, d, body: d, dashed, circles: [], accent: null };
}

export const symbolGlyph = line(
  'collex',
  'M20 7L15 2L5 2L2 5L2 19L5 22L15 22L20 17M16 8L8 8L8 16L16 16M12 12L22 12',
);

export const stations = {
  merchant: line(
    'station:merchant',
    'M3 9L5 3L19 3L21 9L3 9ZM5 9L5 21L19 21L19 9M9 21L9 14L15 14L15 21M10 3L9 9M14 3L15 9',
  ),
  gaffer: line('station:gaffer', 'M3 6L5 4L12 11L16 7L20 11L10 21L6 17L10 13ZM14 5L17 2L22 7L19 10'),
  supervisor: line('station:supervisor', 'M3 4L21 4L21 15L12 21L3 15ZM7 11L11 15L17 8'),
  vending: line('station:vending', 'M5 2L19 2L19 22L5 22ZM8 6L13 6L13 12L8 12ZM16 6L16 8M9 18L15 18'),
  proptable: line('station:proptable', 'M2 9L12 4L22 9L12 14ZM3 10L3 17M21 10L21 17M12 14L12 21'),
  dubbing: line('station:dubbing', 'M3 10L3 14M7 6L7 18M12 2L12 22M17 7L17 17M21 10L21 14'),
  gate: line('station:gate', 'M3 21L3 7L8 2L16 2L21 7L21 21M8 21L8 9L16 9L16 21'),
  exit: line('station:exit', 'M12 3L4 3L4 21L12 21M10 12L22 12M17 7L22 12L17 17'),
} satisfies Record<StationKind, IconData>;

export const mapGlyphs = {
  player: line('map:player', 'M12 2L21 21L12 16L3 21Z'),
  exit: line('map:exit', 'M3 10L13 10L13 4L22 12L13 20L13 14L3 14Z'),
  station: line('map:station', 'M12 2L22 12L12 22L2 12ZM9 12L15 12M12 9L12 15'),
  boss: line('map:boss', 'M3 4L8 9L12 3L16 9L21 4L19 17L12 21L5 17ZM9 14L15 14'),
  cache: line('map:cache', 'M3 8L6 5L18 5L21 8L21 19L3 19ZM3 11L21 11M12 11L12 15'),
  unexplored: line('map:unexplored', 'M3 3L21 3L21 21L3 21Z', true),
};

export function stationGlyph(kind: string): IconData {
  return Object.hasOwn(stations, kind) ? stations[kind as StationKind] : mapGlyphs.station;
}

export const hotbarGlyphs = {
  attack: line('slot:attack', 'M9 12L16 5L22 2L19 8L12 15M6 10L14 18M3 21L9 15'),
  dodge: line('slot:dodge', 'M3 4L11 12L3 20M12 4L20 12L12 20'),
  stim: line('slot:stim', 'M9 3L15 3L15 9L21 9L21 15L15 15L15 21L9 21L9 15L3 15L3 9L9 9Z'),
  gear: line('slot:gear', 'M3 8L8 8L8 5L16 5L16 8L21 8L21 20L3 20ZM3 12L21 12M12 12L12 15'),
  ready: line('state:ready', 'M3 12L9 18L21 5'),
  cooling: line('state:cooling', 'M5 3L19 3L19 6L7 18L7 21L17 21L17 18L5 6Z'),
  empty: line('state:empty', 'M4 4L20 20M20 4L4 20'),
};

export function glyph(data: IconData, size = 24): SVGElement {
  const el = buildIcon(data, size);
  el.setAttribute('class', 'glyph');
  return el;
}
