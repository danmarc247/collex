import type { Item } from '../../src/sim/items/types';

export function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Rebar Halberd ${id}`,
    tier: 3,
    level: 11,
    weaponClass: 'halberd',
    stats: { damage: 20 },
    affixes: [{ id: 'flat_damage', stat: 'damage', value: 4, paradox: false }],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 20,
    ...over,
  };
}
