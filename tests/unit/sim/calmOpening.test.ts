import { expect, test } from 'vitest';
import { speciesById } from '../../../src/sim/enemies/tilesets';
import { buildLevel } from '../../../src/sim/level';
import { calmOpening } from '../../../src/sim/level/calmOpening';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import { CALM_OPENING } from '../../../src/sim/tuning';
import { makeSim } from './helpers';

const { zoneId, floor, radius } = CALM_OPENING;
type Built = ReturnType<typeof buildLevel>;
const isHard = (s: Built['spawns'][number]) => s.elite || s.kind === 'enforcer';
const isNear = (level: Built, s: { x: number; z: number }) =>
  Math.hypot(s.x - level.start.x, s.z - level.start.z) < radius;

test.each([7, 11, 23, 42])('the first stretch holds no enforcer and no elite (seed %i)', (seed) => {
  const before = buildLevel('tenement', seed, floor, zoneId);
  const after = calmOpening(before, zoneId, floor);
  const near = after.spawns.filter((s) => isNear(after, s));
  expect(before.spawns.filter((s) => isNear(before, s)).some(isHard)).toBe(true);
  expect(near.length).toBeGreaterThan(0);
  expect(near.some(isHard)).toBe(false);
  for (const s of near) expect(s.species && speciesById(s.species)?.baseKind).toBe(s.kind);
  // Same places, same packs, and everything beyond the stretch unchanged.
  expect(after.spawns.map(({ x, z, pack }) => [x, z, pack])).toEqual(
    before.spawns.map(({ x, z, pack }) => [x, z, pack]),
  );
  expect(after.spawns.filter((s) => !isNear(after, s))).toEqual(
    before.spawns.filter((s) => !isNear(before, s)),
  );
  expect(after.spawns.some(isHard)).toBe(true);
});

test('later floors and other Zones keep their enemies', () => {
  const level = buildLevel('tenement', 7, 2, zoneId);
  expect(calmOpening(level, zoneId, 2)).toBe(level);
  expect(calmOpening(level, 'subdeck_media', 1)).toBe(level);
});

test('entering Corroded Noir uses the calm stretch', () => {
  const sim = makeSim({ scene: 'hub', seed: 11 });
  expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
  expect(sim.level.spawns.filter((s) => isNear(sim.level, s)).some(isHard)).toBe(false);
});
