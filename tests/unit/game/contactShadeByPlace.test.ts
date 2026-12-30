/** Contact shade costs graphics time in every place and shows on white floors only, so only those draw it. */
import { expect, test } from 'vitest';
import { QUALITY, TEST_QUALITY } from '../../../src/engine/quality';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';

// Scenario: Contact shade by place
test('the tiers high and ultra have contact shade, the others and the test frame do not', () => {
  const on = Object.values(QUALITY).filter((q) => q.ao);
  expect(on.map((q) => q.tier)).toEqual(['high', 'ultra']);
  expect(TEST_QUALITY.ao).toBe(false);
});

test('white floors have the light of their surroundings that the shade needs, dark ones do not', () => {
  for (const id of TILESET_IDS) {
    const { whiteMode, ambientScale } = TILESETS[id];
    if (whiteMode) expect(ambientScale, id).toBeGreaterThan(1.5);
    else expect(ambientScale, id).toBeLessThan(0.5);
  }
});
