import { expect, test } from 'vitest';
import type { SimInternal } from '../../../../src/sim/create';
import { summarizeEnemyAilments } from '../../../../src/sim/systems/ailmentCombos';
import { createSkillLoadout, getSkillLoadout } from '../../../../src/sim/systems/skills';
import { assignSkill } from '../../../../src/sim/systems/skills/loadout';
import { Health, Position } from '../../../../src/sim/world/traits';
import { actions, invulnerable, must, placePlayer, refSim, run, spawn } from '../helpers';

const IDLE = actions();

function flooding(): SimInternal {
  const sim = refSim();
  const bar = getSkillLoadout(sim);
  Object.assign(bar, createSkillLoadout());
  assignSkill(bar, 0, 'slurry_trench');
  invulnerable(sim);
  placePlayer(sim, 12, 12);
  return sim;
}

function target(sim: SimInternal, x: number) {
  const e = spawn(sim, 'enforcer', x, 12, { awake: true });
  e.set(Health, { hp: 9000, max: 9000 });
  return { e, hold: (at: number) => e.set(Position, { x: at, z: 12 }) };
}

const poison = (log: ReturnType<typeof run>, id: number) =>
  log.flatMap(({ tick, ev }) => {
    const e = ev as unknown as { type: string; entity?: number; ailment?: string };
    return e.entity === id && e.ailment === 'poison' ? [{ tick, type: e.type }] : [];
  });

// Scenario: Two pulses poison
test('the second pulse on an enemy poisons it, and the rest of the zone adds nothing', () => {
  const sim = flooding();
  const t = target(sim, 16);
  run(sim, actions({ skill1: true, aimX: 16, aimZ: 12 }), 1);
  const log = run(sim, IDLE, 260, () => t.hold(16));
  const marks = poison(log, t.e as number);
  const builds = marks.filter((m) => m.type === 'enemyAilmentBuildup');
  expect(builds).toHaveLength(2);
  expect(must(builds[1]).tick - must(builds[0]).tick).toBe(30);
  expect(marks.filter((m) => m.type === 'enemyAilmentApply')).toHaveLength(1);
  expect(summarizeEnemyAilments(sim, t.e).ailments.poison.stacks).toBe(1);
});

test('an enemy that walks in late is poisoned just as fast', () => {
  const sim = flooding();
  const t = target(sim, 20);
  run(sim, actions({ skill1: true, aimX: 16, aimZ: 12 }), 1);
  run(sim, IDLE, 130, () => t.hold(20));
  expect(summarizeEnemyAilments(sim, t.e).ailments.poison.active).toBe(false);
  run(sim, IDLE, 70, () => t.hold(16));
  expect(summarizeEnemyAilments(sim, t.e).ailments.poison.active).toBe(true);
});

test('one pulse alone does not poison', () => {
  const sim = flooding();
  const t = target(sim, 16);
  run(sim, actions({ skill1: true, aimX: 16, aimZ: 12 }), 1);
  run(sim, IDLE, 40, () => t.hold(16));
  run(sim, IDLE, 60, () => t.hold(21));
  const now = summarizeEnemyAilments(sim, t.e).ailments.poison;
  expect(now.active).toBe(false);
  expect(now.buildup).toBeGreaterThan(0);
});
