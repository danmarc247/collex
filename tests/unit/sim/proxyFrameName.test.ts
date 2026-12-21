import { describe, expect, it } from 'vitest';
import { SOCKET_PAIR_SYNERGIES } from '../../../src/sim/items/craftingParadox';
import { EFFECT_TEXT, RELICS } from '../../../src/sim/items/flavor';
import { ItemSchema } from '../../../src/sim/items/itemSchema';

const savedItem = (name: string) => ({
  id: 1,
  kind: 'boots',
  base: 'rubber_treads',
  name,
  tier: 4,
  level: 3,
  weaponClass: null,
  stats: { armor: 3 },
  affixes: [],
  effects: ['cardboard_decoy'],
  sockets: null,
  calibration: 0,
  flavor: '',
  value: 10,
});

describe('The enemy "Stand-In" is called "Proxy Frame"', () => {
  it('leaves no "stand-in" in item names, pair names and effect texts', () => {
    const visible = JSON.stringify([RELICS, SOCKET_PAIR_SYNERGIES, EFFECT_TEXT]);
    expect(visible).not.toMatch(/stand-in/i);
    expect(SOCKET_PAIR_SYNERGIES.find((s) => s.id === 'hot_standin')?.name).toBe('Hot Proxy Frame');
  });

  it('shows the present name on an item saved under the old one, and leaves other names alone', () => {
    expect(ItemSchema.parse(savedItem('Stand-In\u2019s Sneakers')).name).toBe('Proxy Frame\u2019s Sneakers');
    expect(ItemSchema.parse(savedItem('Rubber Treads')).name).toBe('Rubber Treads');
  });
});
