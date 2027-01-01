import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { REPAIR_SITES } from '../../../../src/sim/systems/outpostRepairs';
import { Inventory, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { closeSims, held, open, reopen, siteAt, spotAt, stand, veteranSave } from './kit';

afterEach(closeSims);

const ids = REPAIR_SITES.map((s) => s.id);
const hash = (v: string | Uint8Array): string => createHash('sha256').update(v).digest('hex').slice(0, 16);

/** Walkable cells and layout of the five outposts, with the shorter arrivals in II and IV. Walk masks are unchanged. */
const BEFORE = [
  ['98b5c099bc94e32b', 'e94f785bf5799cec'],
  ['b4303d2e052db9ab', 'fd98260325ebe972'],
  ['8706c3912c77084c', '9f8994f4801eaeb0'],
  ['5c3d17fdf8b5622e', '7bdb94b867eff9a6'],
  ['8a5541a1464cf8fa', 'f0fe319594b3a8d2'],
];

describe('the save', () => {
  it('keeps repairs through a round trip', () => {
    const save = veteranSave();
    save.outpostRepairs = { unspent: 2, done: ['hub_gallery', 'hub_bleach'] };
    expect(held(reopen(open(save)))).toEqual({ unspent: 2, done: ['hub_gallery', 'hub_bleach'] });
  });

  it('an old save has nothing repaired and no new field', () => {
    const old = veteranSave();
    expect(old).not.toHaveProperty('outpostRepairs');
    expect(held(open(old))).toEqual({ unspent: 0, done: [] });
  });

  // Scenario: Damaged repair record
  it.each([
    ['text instead of an object', 'broken', { unspent: 0, done: [] }],
    ['a negative count', { unspent: -4, done: ['hub_gallery'] }, { unspent: 0, done: ['hub_gallery'] }],
    [
      'a count that is no number',
      { unspent: 'many', done: ['hub_gallery'] },
      { unspent: 0, done: ['hub_gallery'] },
    ],
    [
      'more repairs than sites',
      { unspent: 900, done: ['hub_gallery'] },
      { unspent: 4, done: ['hub_gallery'] },
    ],
    [
      'unknown and repeated sites',
      { unspent: 1, done: ['hub_gallery', 'moon', 7, 'hub_gallery', '__proto__'] },
      { unspent: 1, done: ['hub_gallery'] },
    ],
    ['no list of sites', { unspent: 1, done: null }, { unspent: 1, done: [] }],
  ])('repairs damage: %s', (_name, damaged, expected) => {
    const save = veteranSave();
    const sim = open({ ...save, outpostRepairs: damaged });
    expect(held(sim)).toEqual(expected);
    expect(sim.world.get(Run)?.level, 'the character is untouched').toBe(27);
    expect(sim.world.get(Inventory)?.items.length).toBe(save.inventory.items.length);
  });
});

describe('the outposts themselves', () => {
  // Scenario: The outposts keep their floor
  it('keep every walkable cell and their layout, broken or repaired', () => {
    for (let depth = 0; depth < 5; depth++) {
      for (const done of [[], ids]) {
        const save = saveAt(depth, { cleared: 3, signed: true, level: 27 });
        const sim = open({ ...save, outpostRepairs: { unspent: 0, done } });
        expect([hash(Uint8Array.from(sim.nav.walk)), hash(JSON.stringify(sim.level))], ids[depth]).toEqual(
          BEFORE[depth],
        );
      }
      closeSims();
    }
  });

  it('leave room to stand at each site', () => {
    for (let depth = 0; depth < 5; depth++) {
      const sim = open(veteranSave(depth));
      expect(() => stand(sim, spotAt(sim, siteAt(depth)))).not.toThrow();
    }
  });
});
