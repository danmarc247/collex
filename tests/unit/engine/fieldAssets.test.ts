import { expect, test } from 'vitest';
import { PLAYER_WEAPONS } from '../../../src/game/view/actors/weapons';
import { buildPropGeometry } from '../../../src/game/view/level/props/propBuilders';
import { screenReel } from '../../../src/game/view/level/transmissions';
import { PROP_KINDS } from '../../../src/sim/level/schema';

test('Every equipped tool fits one prop and carries a live emitter', () => {
  for (const [key, build] of Object.entries(PLAYER_WEAPONS)) {
    const g = build();
    expect(g.getAttribute('position').count / 3, key).toBeLessThanOrEqual(3000);
    expect(g.getAttribute('glow').array.some((n) => n > 0)).toBe(true);
    g.computeBoundingBox();
    const s = g.boundingBox;
    if (!s) throw new Error(key);
    expect(s.containsPoint(s.getCenter(s.min.clone()))).toBe(true);
    g.dispose();
  }
});
test('Dressed sets', () => {
  for (const id of PROP_KINDS) {
    const a = buildPropGeometry(id, 0),
      b = buildPropGeometry(id, 1);
    expect(a.getAttribute('position').array, id).not.toEqual(b.getAttribute('position').array);
    expect(Object.keys(a.attributes)).toEqual(Object.keys(b.attributes));
    a.dispose();
    b.dispose();
  }
});
test('Low and Minimal carry both furniture variants with the same shader inputs', () => {
  for (const id of PROP_KINDS) {
    for (const variant of [0, 1]) {
      const full = buildPropGeometry(id, variant);
      const compact = buildPropGeometry(id, variant, true);
      expect(Object.keys(compact.attributes), id).toEqual(Object.keys(full.attributes));
      const count = compact.getAttribute('position').count;
      expect(count, id).toBeGreaterThan(0);
      expect(count, id).toBeLessThan(full.getAttribute('position').count);
      expect(count / 3, id).toBeLessThanOrEqual(132);
      expect(compact.boundingSphere?.radius, id).toBeGreaterThan(0);
      full.dispose();
      compact.dispose();
    }
  }
});
test('Quiet screens', () => {
  for (const id of [
    'projection_sanctuary',
    'hub_foundry',
    'hub_gallery',
    'hub_bleach',
    'hub_collapse',
  ] as const)
    expect(screenReel(id)).toBeTruthy();
  expect(screenReel('wet_room_finale')).toBeNull();
});
