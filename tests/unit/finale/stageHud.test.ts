import { describe, expect, test } from 'vitest';
import { finaleStage } from '../../../src/game/finale/stageHud';
import type { HudState } from '../../../src/game/hud/state';
import { placeName } from '../../../src/sim/level/place';

const at = (place: string, remainingHostiles: number, bossHp: number | null = null) =>
  finaleStage({
    place,
    boss: bossHp === null ? null : ({ hp: bossHp } as HudState['boss']),
    sectorClearance: { remainingHostiles } as HudState['sectorClearance'],
  });

describe('the interface on the last stage', () => {
  test('HUD relabel: only the arena changes the interface', () => {
    expect(at(placeName('stacks', 0, 'wet_room_finale'), 12)).toBe('fight');
    expect(at(placeName('stacks', 1), 0)).toBe('none');
    expect(at(placeName('hub', 4), 0)).toBe('none');
  });

  test('Closing lines first: the fight is over only when nobody stands', () => {
    const arena = placeName('stacks', 0, 'wet_room_finale');
    expect(at(arena, 0, 900)).toBe('fight');
    expect(at(arena, 0)).toBe('over');
  });
});
