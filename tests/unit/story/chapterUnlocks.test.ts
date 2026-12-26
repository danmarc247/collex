import { InkList } from 'inkjs/full';
import { expect, test } from 'vitest';
import { fresh, type Vars } from './helpers';

function ready(n: number, vars: Vars, seen: number[] = [], gateScene = false) {
  const story = fresh(vars);
  if (gateScene) {
    story.ChoosePathString('hub5_ludo_all_zones_clear');
    while (story.canContinue) story.Continue();
  }
  const told = new InkList('chapters', story);
  for (const chapter of seen) told.AddItem(`ch${String(chapter).padStart(2, '0')}`);
  story.variablesState.$('seen', told);
  return story.EvaluateFunction('chapter_ready', [n]);
}

// A single unmet condition must close each gate even when all other requirements hold.
const gates: [number, Vars, Vars, number?, boolean?][] = [
  [1, { scene: 'tenement' }, { scene: 'hub' }],
  [2, { station: 'merchant', deaths: 1 }, { deaths: 0 }],
  [2, { station: 'merchant', sectors: 1 }, { station: 'gate' }],
  [3, { scene: 'foundry' }, { scene: 'hub' }],
  [3, { scene: 'tenement', kills: 40 }, { kills: 39 }],
  [4, { scene: 'tenement', sectors: 2 }, { sectors: 1 }, 1],
  [5, { zone: 'bloom_gallery', knowledge: 20 }, { knowledge: 19 }],
  [6, { station: 'supervisor', trust_supervisor: 4 }, { trust_supervisor: 3 }],
  [6, { station: 'supervisor', knowledge: 25 }, { knowledge: 24 }],
  [7, { station: 'gaffer', deaths: 2 }, { deaths: 1 }],
  [7, { station: 'gaffer', friction: 20 }, { friction: 19 }],
  [8, { scene: 'foundry', zone: 'bloom_gallery', sectors: 3, knowledge: 30 }, { sectors: 2 }],
  [8, { zone: 'bloom_gallery', sectors: 3, knowledge: 30 }, { knowledge: 29 }],
  [9, { zone: 'white_void', knowledge: 35 }, { zone: 'bloom_gallery' }],
  [10, { scene: 'foundry', zone: 'bloom_gallery', kills: 150, compliance: 55 }, { kills: 149 }],
  [10, { scene: 'foundry', zone: 'bloom_gallery', kills: 150, compliance: 55 }, { compliance: 54 }],
  [11, { depth: 2, station: 'proptable', knowledge: 38, deaths: 1 }, { knowledge: 37 }],
  [12, { depth: 2, station: 'dubbing', trust_dubbing: 5 }, { trust_dubbing: 4 }],
  [12, { depth: 2, station: 'dubbing', knowledge: 45 }, { knowledge: 44 }],
  [13, { zone: 'splintered_web', knowledge: 55 }, { zone: 'white_void' }],
  [14, { station: 'supervisor', depth: 3, knowledge: 65 }, { depth: 2 }, 6],
  [14, { station: 'supervisor', depth: 4, knowledge: 65 }, { knowledge: 64 }, 6],
  [15, { station: 'gate', depth: 4, knowledge: 80 }, { depth: 3 }, 14, true],
  [15, { station: 'gate', depth: 4, knowledge: 80 }, { knowledge: 79 }, 14, true],
  // The gate of Outpost V has already asked for knowledge 90; falling below it must not lose the ending.
  [16, { zone: 'wet_room_finale', knowledge: 0 }, { zone: 'synaptic_cortex' }, 15],
];

test.each(gates)('chapter %i unlocks at %j and rejects %j', (n, vars, change, prior, gateScene) => {
  const seen = prior ? [prior] : [];
  expect(ready(n, vars, seen, gateScene)).toBe(true);
  expect(ready(n, { ...vars, ...change }, seen, gateScene)).toBe(false);
  expect(ready(n, vars, [...seen, n], gateScene)).toBe(false);
  if (prior) expect(ready(n, vars, [], gateScene)).toBe(false);
  if (gateScene) expect(ready(n, vars, seen, false)).toBe(false);
});

test('chapter 17 cannot start independently even after chapter 16', () => {
  expect(ready(17, { zone: 'wet_room_finale', knowledge: 100 }, [15, 16])).toBe(false);
});

const earlyLocations = [
  { scene: 'tenement', depth: 0, zone: '' },
  { scene: 'foundry', depth: 0, zone: '' },
  { scene: 'hub', depth: 1, zone: '' },
] satisfies Vars[];

test.each([
  ...earlyLocations,
  { scene: 'stacks', depth: 1, zone: '' },
  { scene: 'foundry', depth: 0, zone: 'frost_monolith' },
  { scene: 'hub', depth: 3, zone: '' },
])('no chapter 16 in $scene at $depth in $zone even after chapter 15', (location) => {
  expect(ready(16, { ...location, knowledge: 100 }, [15])).toBe(false);
});

test.each(earlyLocations)('early locations override accumulated knowledge in $scene', (location) => {
  const vars = { ...location, knowledge: 100, compliance: 100, kills: 900, sectors: 8, trust_dubbing: 10 };
  const story = fresh(vars);
  expect(story.EvaluateFunction('ambient_act')).toBe(1);
  expect(story.EvaluateFunction('ambient_band')).toBe(0);
  for (const n of [8, 10, 11, 12])
    expect(ready(n, { ...vars, station: n === 11 ? 'proptable' : 'dubbing' })).toBe(false);
});

test('Ludo explains scaled replay before the final gate choices', () => {
  const story = fresh({ scene: 'hub', depth: 4, station: 'gate' });
  story.ChoosePathString('hub5_ludo_all_zones_clear');
  let text = '';
  while (story.canContinue) text += story.Continue();
  expect(text).toMatch(/all fifteen/i);
  expect(text).toMatch(/any zone/i);
  expect(text).toMatch(/your level/i);
  expect(text).toMatch(/level 30/i);
});
