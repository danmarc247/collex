import { expect, test } from 'vitest';
import { CrowdPressure } from '../../../src/game/view/actors/crowdPressure';
import { castingFor } from '../../../src/game/view/level/props/castings';
import { serviceTracks } from '../../../src/game/view/level/props/critters';
import { SECTORS } from '../../../src/shared/tilesets';
import { createRng, deriveSeed } from '../../../src/sim/core';
import { buildLevelSync } from '../../../src/sim/level';
import { neighbours, sweep } from '../../../src/sim/level/generate/layout';

// Scenario: Salvage catalogue
test('one distinct casting per regional zone', () => {
  const designs = SECTORS.flatMap((s) => s.zones.map(castingFor));
  expect(designs).not.toContain(undefined);
  expect(new Set(designs).size).toBe(15);
});
// Scenario: Branches and loops
test('reachable side rooms with occasional local links', () => {
  let ends = 0,
    loops = 0;
  for (let i = 0; i < 100; i++) {
    const { links, plots } = sweep(86, createRng(i), createRng(deriveSeed(i, 'branches')));
    const graph = neighbours(links, plots.length);
    const seen = new Set([0]);
    for (const a of seen) for (const b of graph[a] ?? []) seen.add(b);
    expect(seen.size).toEqual(plots.length);
    if (graph.filter((n) => n.length === 1).length > 2) ends++;
    if (links.length >= plots.length) loops++;
  }
  expect(ends).toBeGreaterThan(0);
  expect(loops).toBeGreaterThan(0);
});
// Scenario: Crowd animation budget
test('busy at display rate before frames are missed, gradual release and no single hitch trigger', () => {
  const p = new CrowdPressure();
  expect(p.update(12, 0.04)).toBe(false);
  expect(p.update(18, 1 / 60)).toBe(true);
  expect(p.update(9, 1 / 60)).toBe(true);
  for (let i = 0; i < 60; i++) p.update(9, 1 / 60);
  expect(p.update(12, 1 / 60)).toBe(false);
  for (let i = 0; i < 3; i++) p.update(12, 0.02);
  expect(p.update(12, 0.02)).toBe(true);
});
test('tiny floor bots stay outside the boss approach and have no finale tracks', () => {
  const level = buildLevelSync('foundry', 10, 1, 'amber_dew');
  const tracks = serviceTracks(level);
  expect(tracks.length).toBeGreaterThan(0);
  expect(tracks.length).toBeLessThanOrEqual(3);
  expect(serviceTracks(level)).toEqual(tracks);
  for (const p of tracks)
    expect(Math.hypot(p.x - level.exit.x, p.z - level.exit.z)).toBeGreaterThanOrEqual(20);
  expect(serviceTracks({ ...level, tilesetId: 'wet_room_finale' })).toEqual([]);
});
