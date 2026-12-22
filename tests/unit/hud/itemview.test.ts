import { describe, expect, test } from 'vitest';
import { compareStats, itemTotals } from '../../../src/game/hud/itemview';
import { describeItem } from '../../../src/sim/items';
import type { Item } from '../../../src/sim/items/types';

function item(id: number, stats: Item['stats'], affixes: Item['affixes'] = []): Item {
  return {
    id,
    kind: 'weapon',
    base: 'x',
    name: `Item ${id}`,
    tier: 2,
    level: 1,
    weaponClass: 'baton',
    stats,
    affixes,
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 1,
  };
}

describe('item comparison', () => {
  test('totals add base stats and affixes', () => {
    const it = item(1, { damage: 10 }, [
      { id: 'a', stat: 'damage', value: 3, paradox: false },
      { id: 'b', stat: 'armor', value: 2, paradox: false },
    ]);
    expect(itemTotals(it)).toEqual({ damage: 13, armor: 2 });
  });
  test('deltas are signed differences against the other item, zeros dropped', () => {
    const a = item(1, { damage: 10, armor: 4 });
    const b = item(2, { damage: 7, armor: 4, critPct: 5 });
    expect(compareStats(a, b)).toEqual([
      { stat: 'damage', delta: 3 },
      { stat: 'critPct', delta: -5 },
    ]);
  });
  test('against an empty slot everything is new', () => {
    expect(compareStats(item(1, { damage: 5 }), null)).toEqual([{ stat: 'damage', delta: 5 }]);
  });
});

test('the comparison counts calibration on the worn weapon before recommending a swap', () => {
  const worn = item(1, { damage: 20 });
  worn.calibration = 10;
  const replacement = item(2, { damage: 25 });
  expect(compareStats(replacement, worn)).toEqual([{ stat: 'damage', delta: -7 }]);
});

test('standing still is named on the item without promising an unconditional gain', () => {
  const worn = item(1, { damage: 20 });
  const candidate = item(2, { damage: 20 }, [
    { id: 'crit_still', stat: 'stillCritPct', value: 15, paradox: false },
  ]);
  worn.weaponClass = candidate.weaponClass = 'rifle';
  expect(compareStats(candidate, worn)).toEqual([]);
  expect(describeItem(candidate).lines.join(' ')).toContain('while standing still');
});
