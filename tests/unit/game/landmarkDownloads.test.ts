import { expect, test } from 'vitest';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import {
  resolveLandmarkGlb,
  SECONDARY_LANDMARKS,
} from '../../../src/game/view/level/stations/landmarkAnchor';
import { TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';

test('a predicted floor requests only the landmark its renderer selects', async () => {
  for (const id of Object.keys(SECONDARY_LANDMARKS) as TilesetId[]) {
    const landmarks = (files: string[]) => files.filter((path) => path.startsWith('assets/landmarks/'));
    const all = landmarks(await placeFiles(id, 'high'));
    expect(all).toHaveLength(2);
    const seen = new Set<string>();
    for (const seed of [0, 2]) {
      const floor = { seed, depth: 1 };
      const selected = resolveLandmarkGlb(floor, TILESETS[id]);
      if (!selected) throw Error(id);
      const files = landmarks(await placeFiles(id, 'high', 'level', floor));
      expect(files).toEqual([selected.slice(1)]);
      seen.add(selected.slice(1));
    }
    expect(seen).toEqual(new Set(all));
  }
});

test('only the next landmark is needed while descending, with no detail download on low', async () => {
  const floor = { seed: 0, depth: 2 };
  expect(await placeFiles('amber_dew', 'high', 'landmark', floor)).toEqual([
    'assets/landmarks/biome_amber_resin_pillar.glb',
  ]);
  expect(await placeFiles('amber_dew', 'low', 'landmark', floor)).toEqual([]);
});
