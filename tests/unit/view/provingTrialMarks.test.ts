/** The floor of a trial: shapes instead of colour alone, and nothing that moves or flashes when calm. */
import * as THREE from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vitest';
import { createTrialMarks } from '../../../src/game/view/actors/provingTrialMarks';
import { DECAL, DecalBatch, type DecalSpec } from '../../../src/game/view/fx/decals';
import { step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems';
import { TRIAL_IDS, TRIAL_START_RING, type TrialId } from '../../../src/sim/world/provingTrials.data';
import { pilotTrial } from '../fixtures/trialPilot';
import { actions, makeSim, must, placePlayer } from '../sim/helpers';

afterEach(() => vi.restoreAllMocks());

/** Plays the whole trial and hands over what was drawn in each step. */
function film(id: TrialId, calm: boolean) {
  const drawn: DecalSpec[] = [];
  let still = -1;
  const push = DecalBatch.prototype.push;
  vi.spyOn(DecalBatch.prototype, 'push').mockImplementation(function (this: DecalBatch, d) {
    drawn.push({ ...d });
    still = this.still.value as number;
    push.call(this, d);
  });
  const sim = makeSim({ scene: 'hub', seed: 7 });
  setActiveChassisProfile(sim, id);
  const group = new THREE.Group();
  const marks = createTrialMarks(group);
  marks.sync(sim, calm);
  expect(group.children).toHaveLength(0);
  step(sim, actions({ commands: [{ type: 'proving_trial', action: 'start' }] }));
  marks.sync(sim, calm);
  const waiting = drawn.splice(0);
  const { center } = must(sim.provingBay);
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  const frames: { phase: string; beat: number; drawn: DecalSpec[] }[] = [];
  let most = 0;
  for (let i = 0; i < 14_400 && must(sim.provingBay).trial; i++) {
    step(sim, pilotTrial(sim));
    marks.sync(sim, calm);
    const trial = must(sim.provingBay).trial;
    most = Math.max(most, marks.count());
    frames.push({ phase: trial?.phase ?? 'over', beat: trial?.beat ?? 0, drawn: drawn.splice(0) });
  }
  return { frames, waiting, still, most, marks, group };
}

const areas = (list: readonly DecalSpec[]) =>
  list.filter((d) => d.shape === DECAL.sector || (d.shape === DECAL.disk && d.stripes > 0));

test.each(TRIAL_IDS)('%s: striped strikes, a pale first cycle and an empty floor afterwards', (id) => {
  const { frames, waiting, most, marks, group } = film(id, false);
  expect(waiting.filter((d) => d.sides === -2)).toHaveLength(1);
  const demo = frames.filter((f) => f.phase === 'demo').flatMap((f) => f.drawn);
  expect(demo.length).toBeGreaterThan(0);
  expect(demo.every((d) => d.stripes === 0 && d.flash === 0)).toBe(true);
  const live = areas(frames.filter((f) => f.phase === 'live').flatMap((f) => f.drawn));
  expect(live.length).toBeGreaterThan(0);
  expect(live.every((d) => d.stripes === 1)).toBe(true);
  expect(live.some((d) => d.flash > 0)).toBe(true);
  expect(frames.at(-1)?.drawn).toHaveLength(0);
  expect(marks.count()).toBe(0);
  expect(most).toBeLessThan(24);
  expect(group.children).toHaveLength(1);
  marks.dispose();
  expect(group.children).toHaveLength(0);
});

test('reduced motion or reduced flashing: the mark fills in thirds, stands still and never flashes', () => {
  const { frames, still, marks } = film('vanguard_breacher', true);
  const live = areas(frames.filter((f) => f.phase === 'live').flatMap((f) => f.drawn));
  expect(still).toBe(1);
  expect(live.every((d) => d.flash === 0)).toBe(true);
  expect(new Set(live.map((d) => d.fill.toFixed(2)))).toEqual(new Set(['0.33', '0.67', '1.00']));
  marks.dispose();
});

test('the target says skill with crossed bars and weapon with one bar', () => {
  const { frames, marks } = film('arc_technician', false);
  const bars = (f: (typeof frames)[number]) =>
    f.drawn.filter((d) => d.shape === DECAL.line && d.sz > d.sx * 4).length;
  const live = frames.filter((f) => f.phase === 'live');
  expect(new Set(live.filter((f) => f.beat === 0).map(bars))).toEqual(new Set([2]));
  expect(live.filter((f) => f.beat === 1).some((f) => bars(f) === 1)).toBe(true);
  marks.dispose();
});
