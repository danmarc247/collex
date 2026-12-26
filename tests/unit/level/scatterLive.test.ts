import { expect, test } from 'vitest';
import { HEX_DIRS, hexToWorld } from '../../../src/sim/core';
import { rectCenter } from '../../../src/sim/level/builder';
import { buildLevel, type Level } from '../../../src/sim/level/index';
import { propLimit } from '../../../src/sim/level/scatterTuning';
import { Tile } from '../../../src/sim/level/schema';
import { circleFree } from '../../../src/sim/systems/collide';
import { PLAYER } from '../../../src/sim/tuning';
import { buildNav, cellAt } from '../../../src/sim/world/nav';

// For adjacent hex centres, the tightest clearance against a third hex is at the shared edge.
function playerRoute(level: Level) {
  const nav = buildNav(level);
  const start = cellAt(nav, level.start.x, level.start.z);
  const goal = cellAt(nav, level.exit.x, level.exit.z);
  const queue = [start];
  const seen = new Set(queue);
  for (const index of queue) {
    if (index === goal) return true;
    const col = index % nav.w,
      row = Math.floor(index / nav.w);
    const from = hexToWorld(col, row);
    for (const [dx, dy] of HEX_DIRS[row & 1] ?? []) {
      const x = col + dx,
        y = row + dy;
      if (x < 0 || x >= nav.w || y < 0 || y >= nav.h) continue;
      const next = y * nav.w + x;
      if (!nav.walk[next] || seen.has(next)) continue;
      const to = hexToWorld(x, y);
      if (!circleFree(nav, (to.x + from.x) / 2, (to.z + from.z) / 2, PLAYER.radius)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return false;
}

test.each(['tenement', 'foundry', 'stacks'] as const)(
  '%s props respect metric routes, stations, spacing, yaw and budget',
  (theme) => {
    let litter = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const level = buildLevel(theme, seed, 0);
      expect(playerRoute(level), `${theme} seed ${seed}`).toBe(true);
      const rooms = level.rooms;
      const first = rooms.find((r) => r.kind === 'start')?.id;
      const exit = rooms.find((r) => r.kind === 'exit')?.id;
      if (first === undefined || exit === undefined) throw new Error('missing route');
      const queue = [first],
        parents = new Map([[first, -1]]);
      for (const id of queue)
        for (const [a, b] of level.links) {
          const other = a === id ? b : b === id ? a : -1;
          if (other >= 0 && !parents.has(other)) {
            parents.set(other, id);
            queue.push(other);
          }
        }
      const main = new Set<number>();
      for (let i = exit; i >= 0; i = parents.get(i) ?? -1) main.add(i);
      expect(main.has(first)).toBe(true);
      const centres = rooms.map((room) => {
        const c = rectCenter(room);
        return hexToWorld(c.x, c.y);
      });
      const links = level.links.map(([i, j]) => {
        const a = centres[i],
          b = centres[j];
        if (!a || !b) throw new Error('missing centre');
        return { a, dx: b.x - a.x, dz: b.z - a.z, width: main.has(i) && main.has(j) ? 2.4 : 1.6 };
      });
      const props = level.props;
      expect(new Set(props.map((p) => p.kind)).size).toBeLessThanOrEqual(8);
      const reds = props.filter((p) => p.kind === 'barrel_red').length;
      expect(reds).toBeGreaterThanOrEqual(4);
      expect(reds).toBeLessThanOrEqual(8);
      if (theme !== 'stacks' && level.tiles.filter((t) => t === Tile.FLOOR).length >= 2500)
        expect(props.length).toBeGreaterThanOrEqual(300);
      expect(props.length).toBeLessThanOrEqual(propLimit(level.tiles.filter((t) => t === Tile.FLOOR).length));
      for (const [i, p] of props.entries()) {
        const radius = p.solid ? 0.7 : 0.4;
        const check = (dist: number, min: number, label: string) => {
          if (dist < min) throw new Error(`${theme} ${seed} ${label} ${dist} < ${min} ${p.kind}`);
        };
        check(Math.hypot(p.x - level.start.x, p.z - level.start.z), 6 + radius, 'start');
        check(Math.hypot(p.x - level.exit.x, p.z - level.exit.z), 5 + radius, 'exit');
        for (const s of level.stations)
          check(Math.hypot(p.x - s.x, p.z - s.z), (s.kind === 'merchant' ? 3.5 : 3) + radius, 'station');
        for (const { a, dx, dz, width } of links) {
          const x = p.x - a.x,
            z = p.z - a.z;
          const t = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz)));
          check(Math.hypot(x - t * dx, z - t * dz), width + radius, 'route');
        }
        for (let j = 0; j < i; j++) {
          const q = props[j];
          if (q) check(Math.hypot(q.x - p.x, q.z - p.z), p.solid && q.solid ? 1.1 : 0.7, 'spacing');
        }
        if (p.yaw !== undefined) {
          expect(p.solid).toBe(false);
          expect(p.yaw).toBeGreaterThanOrEqual(0);
          expect(p.yaw).toBeLessThan(2 * Math.PI);
          expect((p.yaw * 8) / Math.PI).toBeCloseTo(Math.round((p.yaw * 8) / Math.PI));
          litter++;
        }
      }
    }
    expect(litter).toBeGreaterThan(0);
  },
  60000,
);
