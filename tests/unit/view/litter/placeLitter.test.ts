/** Spec ground-litter: where the parts lie in the real levels of all 16 Zones. */
import { describe, expect, test } from 'vitest';
import { LITTER_HEIGHT } from '../../../../src/game/view/level/litter';
import type { Disc } from '../../../../src/game/view/level/litter/ground';
import { keepClear } from '../../../../src/game/view/level/litter/keepClear';
import { LITTER, type ZoneTileset } from '../../../../src/game/view/level/litter/litterTable.data';
import { partSize } from '../../../../src/game/view/level/litter/parts';
import { type LitterPlan, placeLitter } from '../../../../src/game/view/level/litter/placeLitter';
import { HEX_R, hexToWorld, worldToHex } from '../../../../src/sim/core';
import { destroySim } from '../../../../src/sim/create';
import { type Level, Tile } from '../../../../src/sim/level';
import { step } from '../../../../src/sim/step';
import { summarize } from '../../../../src/sim/summary';
import {
  getWorldFloorHazardsState,
  readLateZoneHazards,
  setLateZoneHazards,
} from '../../../../src/sim/systems';
import { noActions } from '../../../../src/sim/world/actions';
import { zoneSim } from './zoneSims';

const zones = Object.keys(LITTER) as ZoneTileset[];
const plan = (level: Level, clear: readonly Disc[], id: ZoneTileset): LitterPlan =>
  placeLitter(level, LITTER[id], clear);

/** Metres from a point to the outline of the nearest hexagon that is no floor, measured edge by edge. */
function toWall(level: Level, x: number, z: number, limit: number): number {
  const { col, row } = worldToHex(x, z);
  let best = limit;
  for (let r = row - 3; r <= row + 3; r++)
    for (let c = col - 3; c <= col + 3; c++) {
      if (c >= 0 && r >= 0 && c < level.w && r < level.h && level.tiles[r * level.w + c] === Tile.FLOOR)
        continue;
      const o = hexToWorld(c, r);
      for (let k = 0; k < 6; k++) {
        const [a, b] = [k, k + 1].map((n) => ({
          x: o.x + HEX_R * Math.sin((n * Math.PI) / 3),
          z: o.z + HEX_R * Math.cos((n * Math.PI) / 3),
        })) as [Disc, Disc];
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / HEX_R ** 2));
        best = Math.min(best, Math.hypot(x - a.x - t * (b.x - a.x), z - a.z - t * (b.z - a.z)));
      }
    }
  return best;
}

describe.each(zones)('%s', (id) => {
  const sim = zoneSim(id);
  const { level } = sim;
  const clear = keepClear(sim);
  const { pieces, smudges } = plan(level, clear, id);
  destroySim(sim);

  // Scenario: Corners collect more
  test('within 1.5 m of a wall lie at least twice as many parts per square metre as in the open', () => {
    const parts = { near: 0, open: 0 };
    const area = { near: 0, open: 0 };
    for (const p of pieces) parts[toWall(level, p.x, p.z, 3) < 1.5 ? 'near' : 'open']++;
    level.tiles.forEach((tile, i) => {
      if (tile !== Tile.FLOOR) return;
      const c = hexToWorld(i % level.w, Math.floor(i / level.w));
      area[toWall(level, c.x, c.z, 3) < 1.5 ? 'near' : 'open']++;
    });
    // Enough to be seen: a stretch of 10 m along a wall shows at least three.
    expect(parts.near / area.near).toBeGreaterThan(0.2);
    expect(parts.near / area.near).toBeGreaterThanOrEqual((2 * parts.open) / Math.max(1, area.open));
    expect(smudges.length).toBeGreaterThan(1);
  });

  // Scenario: Clear of things that matter
  test('no part lies within 0.9 m of what the player uses or must avoid, in a wall or off the floor', () => {
    expect(clear.length).toBeGreaterThanOrEqual(2 + level.stations.length);
    let [nearest, highest, offFloor] = [Infinity, 0, 0];
    for (const p of pieces) {
      const { halfX, halfZ, height } = partSize(p.part);
      const reach = Math.hypot(halfX, halfZ) * p.scale;
      for (const d of clear) nearest = Math.min(nearest, Math.hypot(p.x - d.x, p.z - d.z) - reach - d.radius);
      const { col, row } = worldToHex(p.x, p.z);
      if (level.tiles[row * level.w + col] !== Tile.FLOOR) offFloor++;
      highest = Math.max(highest, LITTER_HEIGHT + height * p.scale);
    }
    expect(nearest).toBeGreaterThanOrEqual(0.9 - 1e-6);
    expect(offFloor).toBe(0);
    expect(highest).toBeLessThan(0.12);
  });
});

test('the hazards of a running Zone are the ones the litter keeps clear of', () => {
  const steps = (id: ZoneTileset) => {
    const sim = zoneSim(id);
    const clear = keepClear(sim);
    setLateZoneHazards(sim, true);
    step(sim, noActions(), 1 / 60);
    return { sim, covers: (x: number, z: number) => clear.some((d) => Math.hypot(d.x - x, d.z - z) < 0.01) };
  };
  const late = steps('frost_monolith');
  const circles = readLateZoneHazards(late.sim)?.hazards ?? [];
  expect(circles.length).toBeGreaterThan(0);
  for (const h of circles) expect(late.covers(h.x, h.z)).toBe(true);

  const forge = steps('ferrofluid_forge');
  const traps = getWorldFloorHazardsState(forge.sim);
  if (!traps || !forge.sim.act2Hazards) throw new Error('Missing Foundry hazards');
  expect(traps.pressureVents.length + traps.slagCanisters.length).toBeGreaterThan(0);
  for (const h of [...traps.pressureVents, ...traps.slagCanisters, ...traps.coolantConduits])
    expect(forge.covers(h.x, h.z)).toBe(true);
  for (const p of forge.sim.act2Hazards.pools) expect(forge.covers(p.x, p.z)).toBe(true);
});

// Scenario: Same level, same litter
test('one seed gives the same parts, another seed others, and the simulation does not notice', () => {
  const run = (withLitter: boolean, seed = 7) => {
    const sim = zoneSim('subdeck_media', seed);
    const before = JSON.stringify(sim.level);
    const lying = withLitter ? plan(sim.level, keepClear(sim), 'subdeck_media') : null;
    expect(JSON.stringify(sim.level)).toBe(before);
    for (let i = 0; i < 120; i++) step(sim, { ...noActions(), moveX: 1 }, 1 / 60);
    return { lying, after: JSON.stringify(summarize(sim)) };
  };
  const [first, again, without] = [run(true), run(true), run(false)];
  expect(again.lying).toEqual(first.lying);
  expect(run(true, 8).lying).not.toEqual(first.lying);
  expect(first.after).toBe(without.after);
});
