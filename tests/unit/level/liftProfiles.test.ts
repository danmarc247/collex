import { expect, test } from 'vitest';
import { STATION_BUILDERS } from '../../../src/game/view/level/stations/stationBuilders';
import { SECTORS } from '../../../src/shared/tilesets';

test('lift silhouettes vary but the lit deck, approach and triangle count stay fixed', () => {
  const exit = STATION_BUILDERS.exit;
  if (!exit) throw Error('missing lift');
  const stock = exit();
  const base = stock.getAttribute('position');
  const shapes = new Set<string>();
  for (const sector of SECTORS)
    for (const id of [...sector.zones, ...(sector.finale ? [sector.finale] : [])]) {
      const lift = exit(id);
      const pos = lift.getAttribute('position');
      expect(pos.count).toBe(base.count);
      expect(lift.getAttribute('aSurf').array).toEqual(stock.getAttribute('aSurf').array);
      let unchanged = true;
      let reach = 0,
        clearance = Infinity;
      const tips = [0, 0, 0, 0];
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        if (base.getY(i) <= 0.36 || sector.sector === 1)
          unchanged &&= x === base.getX(i) && y === base.getY(i) && z === base.getZ(i);
        if (y > 0.36) {
          reach = Math.max(reach, Math.abs(x), Math.abs(z));
          clearance = Math.min(clearance, Math.hypot(x, z));
        }
        const n = (base.getX(i) > 0 ? 2 : 0) + (base.getZ(i) > 0 ? 1 : 0);
        tips[n] = Math.max(tips[n] ?? 0, y);
      }
      expect(unchanged, id).toBe(true);
      expect(reach, id).toBeLessThanOrEqual(1.557);
      expect(clearance, id).toBeGreaterThan(1.06);
      expect(lift.boundingSphere?.radius).toBeLessThan(3);
      if (id === 'wet_room_finale') expect(Math.max(...tips)).toBeLessThan(1.05);
      shapes.add(tips.map((h) => h.toFixed(2)).join(','));
      lift.dispose();
    }
  expect(shapes.size).toBe(14);
  stock.dispose();
});
