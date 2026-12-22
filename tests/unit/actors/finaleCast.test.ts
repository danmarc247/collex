import { expect, test } from 'vitest';
import { castFor } from '../../../src/game/view/actors/cast';
import { buildWetRoomFinale, FINALE_CHAIR } from '../../../src/sim/level/wetRoomFinale';

test('Seated speaker: Anselm Tern sits in the chair of the arena, and nobody else is staged there', () => {
  const cast = castFor(buildWetRoomFinale(7));
  expect(cast).toHaveLength(1);
  expect(cast[0]).toMatchObject({ loop: 'Sit_Chair_Idle', station: '' });
  expect(Math.hypot((cast[0]?.x ?? 0) - FINALE_CHAIR.x, (cast[0]?.z ?? 0) - FINALE_CHAIR.z)).toBeLessThan(
    0.6,
  );
});
