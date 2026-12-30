/** The floor marks of the operator on the line: one shape per call, no hazard stripes, still when calm. */
import { afterEach, expect, test } from 'vitest';
import { DECAL, type DecalBatch, type DecalSpec } from '../../../src/game/view/fx/decals';
import { SupportMarks } from '../../../src/game/view/fx/supportMarks';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { must, spawn } from '../sim/helpers';
import {
  callOf,
  choose,
  cleared,
  clearStage,
  closeAll,
  deploy,
  group,
  placeAt,
  until,
} from '../sim/relayPartners/stage';

afterEach(closeAll);

function drawn(sim: SimInternal, time: number, calm: boolean): DecalSpec[] {
  const out: DecalSpec[] = [];
  const marks = new SupportMarks();
  marks.calm = calm;
  marks.update(sim, 1, time, { push: (d: DecalSpec) => out.push({ ...d }) } as unknown as DecalBatch);
  return out;
}
const places = (list: DecalSpec[]) => list.map(({ x, z }) => [x, z]);

test('a flank: chevrons that drift, or stand still when calm, and corners round the group', () => {
  const sim = cleared();
  choose(sim, 'kroll');
  deploy(sim, 'splintered_web');
  const at = clearStage(sim, 14);
  group(sim, at, -12);
  expect(drawn(sim, 0, false)).toHaveLength(0);
  expect(until(sim, 90, () => callOf(sim) !== null)).toBeGreaterThan(0);
  const marks = drawn(sim, 0.1, false);
  expect(marks).toHaveLength(3 * 2 + 4 * 2);
  expect(marks.every((d) => d.shape === DECAL.line && d.stripes === 0 && d.flash === 0)).toBe(true);
  expect(places(drawn(sim, 0.3, false))).not.toEqual(places(marks));
  expect(places(drawn(sim, 0.3, true))).toEqual(places(drawn(sim, 0.1, true)));
});

test('a cast: a ring with four ticks round the caster and no chevrons', () => {
  const sim = cleared();
  choose(sim, 'solis');
  deploy(sim, 'splintered_web');
  const at = clearStage(sim, 6);
  const near = placeAt(at, 2.4);
  spawn(sim, 'enforcer', near.x, near.z, { pack: 901, elite: true, level: 27, awake: true });
  expect(until(sim, 700, () => callOf(sim) !== null)).toBeGreaterThan(0);
  const marks = drawn(sim, 0.1, false);
  expect(marks.filter((d) => d.shape === DECAL.ring)).toHaveLength(1);
  expect(marks).toHaveLength(5);
  const call = must(callOf(sim));
  expect(marks[0]).toMatchObject({ x: call.x, z: call.z });
});
