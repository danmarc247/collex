/** The bar of a boss hangs just over its head, whether it is drawn at normal size or as an elite. */
import { expect, test } from 'vitest';
import { bossBarHeight } from '../../../src/game/hud/bossName';
import { bossSpecForTileset, drawnBossHeight } from '../../../src/game/view/actors/bossSpecs';
import { BOSS_SIZE } from '../../../src/game/view/actors/tuning';
import { SECTORS } from '../../../src/game/view/level/tilesets';
import type { Level } from '../../../src/sim/level';

test.each([false, true])('over the head of every boss, elite: %s', (elite) => {
  for (const zone of SECTORS.flatMap((s) => [...s.zones, ...(s.finale ? [s.finale] : [])])) {
    const spec = bossSpecForTileset(zone);
    const drawn = drawnBossHeight(spec, elite);
    expect(drawn).toBeCloseTo(spec.targetHeight * (elite ? BOSS_SIZE.floor : BOSS_SIZE.zone));
    const bar = bossBarHeight({ tilesetId: zone, theme: 'foundry' } as unknown as Level, elite);
    expect(bar - drawn, zone).toBeGreaterThan(0.15);
    expect(bar - drawn, zone).toBeLessThan(0.6);
  }
});

test('the boss at the end of a Zone is not drawn smaller than the guard of a floor', () => {
  expect(BOSS_SIZE.zone).toBeGreaterThanOrEqual(BOSS_SIZE.floor);
});
