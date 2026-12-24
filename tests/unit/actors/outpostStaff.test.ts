import { beforeAll, expect, test } from 'vitest';
import { castFor } from '../../../src/game/view/actors/cast';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/content/registerBuiltInSectors';
import { buildLevel, type Level } from '../../../src/sim/level';
import { buildNav, walkable } from '../../../src/sim/nav';

const STAFFED = ['merchant', 'gaffer', 'supervisor'];
/** Half the width of what is built at each station, in metres (stationBuilders.ts). */
const HALF = { merchant: 1.25, gaffer: 0.75, supervisor: 0.85 } as const;
const staff = (level: Level) => castFor(level).filter((c) => c.station !== '');

beforeAll(ensureBuiltInSectorsRegistered);

test('Staff in sight: in Outposts II to V they stand beside their station on free floor', () => {
  for (const depth of [1, 2, 3, 4]) {
    const level = buildLevel('hub', 7, depth);
    const nav = buildNav(level);
    const people = staff(level);
    expect(people.map((c) => c.station).sort()).toEqual([...STAFFED].sort());
    for (const c of people) {
      const s = level.stations.find((x) => x.kind === c.station);
      if (!s) throw Error(c.station);
      const a = (s.rot * Math.PI) / 2;
      const side = (c.x - s.x) * Math.cos(a) - (c.z - s.z) * Math.sin(a);
      const clear = Math.abs(side) - HALF[c.station as keyof typeof HALF];
      expect(clear, `outpost ${depth + 1} ${c.station}`).toBeGreaterThan(0.25);
      expect(walkable(nav, c.x, c.z), `outpost ${depth + 1} ${c.station}`).toBe(true);
    }
  }
});

test('One person per station: Outpost I has its own operators and gets no second staff', () => {
  const level = buildLevel('hub', 7, 0);
  expect(level.stations.some((s) => STAFFED.includes(s.kind))).toBe(true);
  expect(staff(level)).toEqual([]);
});

test('Different start of the staff: no two begin their work together', () => {
  for (const depth of [1, 2, 3, 4]) {
    const phases = staff(buildLevel('hub', 7, depth)).map((c) => c.phase);
    for (const [i, a] of phases.entries())
      for (const b of phases.slice(i + 1)) expect(Math.abs(a - b)).toBeGreaterThan(1);
  }
});
