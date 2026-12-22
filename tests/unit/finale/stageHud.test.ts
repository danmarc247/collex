import { describe, expect, test } from 'vitest';
import { isFinaleStage } from '../../../src/game/finale/stageHud';
import { placeName } from '../../../src/sim/level/place';

describe('the interface on the last stage', () => {
  test('HUD relabel: only the arena changes the interface', () => {
    expect(isFinaleStage({ place: placeName('stacks', 0, 'wet_room_finale') })).toBe(true);
    expect(isFinaleStage({ place: placeName('stacks', 1) })).toBe(false);
    expect(isFinaleStage({ place: placeName('hub', 4) })).toBe(false);
  });
});
