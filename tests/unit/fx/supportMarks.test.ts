/** The floor marks of the support enemies differ in shape and look like no attack. Spec: enemy-support-roles. */
import { afterEach, expect, test } from 'vitest';
import { DECAL, type DecalBatch, type DecalSpec } from '../../../src/game/view/fx/decals';
import { SupportMarks } from '../../../src/game/view/fx/supportMarks';
import type { SupportRole } from '../../../src/shared/supportRoles';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { setSupportRole } from '../../../src/sim/systems/supportRoles';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Player } from '../../../src/sim/world/traits';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

function stage(role: SupportRole, steps: number) {
  const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
  sims.push(sim);
  const hero = sim.world.queryFirst(Player);
  const P = hero?.get(Player);
  if (P) hero?.set(Player, { ...P, iframes: 1e6 });
  const e = spawnEnemy(sim, 'standin', 12, 5, { pack: 1, elite: false, level: 1, awake: true });
  setSupportRole(sim, e, role);
  const ally = spawnEnemy(sim, 'standin', 9, 5, { pack: 2, elite: false, level: 1, awake: false });
  ally.set(Health, { hp: 1, max: 1000 });
  for (let i = 0; i < steps; i++) step(sim, noActions());
  const marks = new SupportMarks();
  return {
    sim,
    e,
    marks,
    draw(time: number): DecalSpec[] {
      const seen: DecalSpec[] = [];
      marks.update(sim, 1, time, { push: (d: DecalSpec) => seen.push({ ...d }) } as unknown as DecalBatch);
      return seen;
    },
  };
}

test('a shield shows the cone it covers in front and behind, and nothing while it is down', () => {
  const { sim, e, draw } = stage('carrier', 2);
  const [front, cover] = draw(0);
  expect([front?.shape, cover?.shape]).toEqual([DECAL.sector, DECAL.sector]);
  expect(front?.arc).toBeCloseTo((120 * Math.PI) / 180);
  expect(cover?.sx).toBe(2);
  const E = e.get(Enemy);
  if (E) e.set(Enemy, { ...E, state: 'stagger', stateSteps: 0 });
  step(sim, noActions());
  expect(draw(0)).toEqual([]);
});

test('a repair draws dashes to the ally; they stand still with reduced motion', () => {
  const { marks, draw } = stage('repairer', 2);
  const at = (time: number) => draw(time).filter((d) => d.shape === DECAL.line);
  expect(at(0).length).toBeGreaterThan(4);
  expect(at(0.1)[0]?.x).not.toBeCloseTo(at(0)[0]?.x ?? 0, 3);
  marks.calm = true;
  expect(at(0.1)).toEqual(at(0));
});

test('a call fills circles at the caller and at both places', () => {
  const { sim, draw } = stage('caller', 70);
  const fills = () => draw(0).flatMap((d) => (d.shape === DECAL.disk ? [d.fill] : []));
  const early = fills();
  expect(early).toHaveLength(3);
  for (let i = 0; i < 40; i++) step(sim, noActions());
  expect(fills()[0]).toBeGreaterThan(early[0] ?? 1);
});

test('no mark has the stripes of an attack, and a turret has only its attack line', () => {
  for (const role of ['carrier', 'repairer', 'caller'] as const) {
    const seen = stage(role, 70).draw(0);
    expect(seen.length, role).toBeGreaterThan(0);
    expect(seen.every((d) => d.stripes === 0)).toBe(true);
  }
  expect(stage('turret', 70).draw(0)).toEqual([]);
});
