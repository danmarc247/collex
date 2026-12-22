import { expect, test } from 'vitest';
import { initialHudState } from '../../src/game/hud';
import { createMinimap } from '../../src/game/hud/minimap';
import { EMPTY_FEED } from '../../src/game/hud/minimap/data';
import { hexToWorld } from '../../src/sim/hex';
import { walkableLine } from '../../src/sim/route';

const pin = (col: number, row: number) => ({ col, row, ...hexToWorld(col, row) });
test('the minimap follows the last of two pins around a wall and clears on arrival', () => {
  const w = 52,
    h = 18;
  const walk = new Uint8Array(w * h).fill(1);
  for (let row = 1; row < 14; row++) walk[row * w + 25] = 0;
  const grid = { w, h, walk };
  const s = {
    ...initialHudState(),
    map: { w, h, tiles: walk, rev: 1 },
    me: { ...pin(4, 8), angle: 0 },
    minimap: { ...EMPTY_FEED, grid, tick: 0 },
  };
  const mm = createMinimap();
  document.body.append(mm.el);
  try {
    mm.update(s);
    mm.setWaypoint(pin(10, 8));
    mm.setWaypoint(pin(44, 8));
    mm.update(s);
    const path = mm.route();
    expect(path.length).toBeGreaterThan(2);
    expect(path.at(-1)).toEqual(hexToWorld(44, 8));
    const nav = { ...grid, dist: new Uint16Array(w * h), target: -1 };
    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1],
        next = path[i];
      expect(prev && next && walkableLine(nav, prev, next)).toBe(true);
    }
    mm.update({ ...s, me: { ...pin(44, 8), angle: 0 } });
    expect(mm.route()).toEqual([]);
  } finally {
    mm.dispose?.();
    mm.el.remove();
  }
});
