import { describe, expect, test } from 'vitest';
import { TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';

describe('the picture of the last stage', () => {
  test('Markers over paint: only the arena darkens its stage paint', () => {
    for (const [id, look] of Object.entries(TILESET_FLOOR)) {
      expect(look.paintLight, id).toBe(id === 'wet_room_finale' ? 0.3 : 1);
    }
  });
});
