import { expect, test, vi } from 'vitest';
import { buildHallGeometry } from '../../../src/game/view/level/finaleHall/slabGeometry';

test('the slabs of the finale hall are built without a warning, and mirrored halves face outwards', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const hall = buildHallGeometry();
  expect(warn.mock.calls).toEqual([]);
  warn.mockRestore();
  // Each triangle winds the way its normal points, on both halves of a pair.
  const pos = hall.getAttribute('position');
  const normal = hall.getAttribute('normal');
  const part = hall.getAttribute('aPart');
  let wrong = 0;
  for (let i = 0; i < pos.count; i += 3) {
    if (part.getZ(i) === 2) continue;
    const at = (k: number) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)] as const;
    const [a, b, c] = [at(0), at(1), at(2)];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing =
      (uy * vz - uz * vy) * normal.getX(i) +
      (uz * vx - ux * vz) * normal.getY(i) +
      (ux * vy - uy * vx) * normal.getZ(i);
    if (facing < -1e-6) wrong++;
  }
  expect(wrong).toBe(0);
});
