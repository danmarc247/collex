/** Item texts use no film-set wording (DESIGN.md, Narrative & Framing Rule). Bead: Collex-vvw8.6. */
import { describe, expect, test } from 'vitest';
import { ACT2_TIER4_RELIC_CATALOG } from '../../../src/sim/enemies/act2FoundryRoster';
import { AFFIXES } from '../../../src/sim/items/affixes';
import { BASES, GEMS } from '../../../src/sim/items/bases';
import { SOCKET_PAIR_SYNERGIES } from '../../../src/sim/items/craftingParadox';
import * as flavor from '../../../src/sim/items/flavor';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';

const FILM_WORDS =
  /\b(takes?|cuts?|reels?|slates?|directors?|audiences?|greenroom|films?|movies?|scenes?|actors?|props?|script(s|ed)?|unscripted|rehears\w*|stunt|cameras?|on-camera|off-camera|credited|stage|cue card|call sheet|boom operator|best boy)\b/i;

/** Every text in a value. Keys and ids are not shown to the player. */
function texts(value: unknown, key = ''): string[] {
  if (typeof value === 'string')
    return ['id', 'base', 'effect', 'lens', 'cue', 'kind', 'weaponClass'].includes(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((v) => texts(v, key));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => texts(v, k));
  return [];
}

const savedName = (name: string) =>
  ItemSchema.parse({
    id: 1,
    kind: 'boots',
    base: 'rubber_treads',
    name,
    tier: 5,
    level: 3,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
  }).name;

describe('item wording', () => {
  test.each([
    ['names, tells, relics and effects', { ...flavor }],
    ['bases', BASES],
    ['lenses and cue cores', GEMS],
    ['socket pairs', SOCKET_PAIR_SYNERGIES],
    ['affixes', AFFIXES],
    ['signature relics', SIGNATURE_RELICS],
    ['Sector II relics', ACT2_TIER4_RELIC_CATALOG],
  ])('%s hold no film word', (_, source) => {
    const all = texts(source);
    expect(all.length).toBeGreaterThan(3);
    expect(all.filter((text) => FILM_WORDS.test(text))).toEqual([]);
  });

  test('items saved under a film name show the present one', () => {
    expect(savedName('Rubber Treads, Take 12')).toBe('Rubber Treads, Batch 12');
    expect(savedName('Rubber Treads, Slate 40')).toBe('Rubber Treads, Unit 40');
    expect(savedName('Focal Length: Rubber Treads')).toBe('Null Index: Rubber Treads');
    expect(savedName('Focal Length: Adequate')).toBe('Focal Length: Adequate');
    expect(savedName('Cut to Black')).toBe('Blackout');
    expect(savedName('Rubber Treads')).toBe('Rubber Treads');
  });
});
