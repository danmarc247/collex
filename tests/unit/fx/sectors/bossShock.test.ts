/** The push of a phase change is drawn as one wave in Sectors III to V; what stays is the immunity shell. */
import { afterEach, expect, test } from 'vitest';
import { DECAL } from '../../../../src/game/view/fx/decals';
import { earlyShockRings, SHOCK } from '../../../../src/game/view/fx/sectors/bossShock';
import { observeWorld } from '../../../../src/sim/observations';
import {
  drainPendingBossAddSpawns,
  drainPendingBossAttackEffects,
  getActiveLiveBossTelegraphs,
  type RegisterLiveBossOptions,
  registerLiveBoss,
} from '../../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../../src/sim/systems/combat';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Health, Run } from '../../../../src/sim/world/traits';
import { drawer, foe, galleryArena, lateArena, type Mark, run } from './arena';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

/** Hurts the boss of this zone below the first threshold. */
function breakPhase(sim: SimInternal, zoneId: RegisterLiveBossOptions['zoneId']) {
  const view = drawer();
  cleanup.push(
    () => sim.world.destroy(),
    () => view.dispose(),
  );
  const boss = foe(sim, 'understudy', 9);
  // As strong as the boss, so that the level gap does not shrink the hit below the threshold.
  const run0 = sim.world.get(Run);
  if (run0) sim.world.set(Run, { ...run0, level: 15 });
  const live = registerLiveBoss(sim, boss, { zoneId });
  const bespoke = live.sector === 3 || live.sector === 4;
  run(sim, 2);
  const max = boss.get(Health)?.max ?? 0;
  boss.set(Health, { hp: max * (bespoke ? 0.76 : 0.67), max });
  damageEnemy(sim, boss, max * 0.05, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  if (bespoke) run(sim, 1);
  expect(live.phaseShiftHistory).toHaveLength(1);
  return view;
}
const waves = (marks: Mark[]) =>
  marks.filter((m) => m.shape === DECAL.ring && !m.striped).map((m) => m.sx * 0.88);

test.each([
  ['polarized_prism', galleryArena],
  ['white_void', lateArena],
  ['astrolabe_abyss', lateArena],
] as const)('%s: one wave runs outwards to the edge of the push and is gone', (zone, arena) => {
  const sim = arena(zone as never);
  const view = breakPhase(sim, zone);
  expect(earlyShockRings(observeWorld(sim).rings)).toHaveLength(0);
  const seen: number[] = [];
  let steps = 0;
  for (; steps < 60; steps++) {
    const wide = waves(view.draw(sim)).filter((r) => r > 1.5);
    if (wide.length === 0 && seen.length > 0) break;
    seen.push(...wide);
    run(sim, 1);
  }
  expect(seen.length).toBeGreaterThan(SHOCK.runSteps);
  for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual((seen[i - 1] ?? 0) - 1e-6);
  expect(Math.max(...seen)).toBeGreaterThan(5);
  expect(steps).toBeLessThanOrEqual(SHOCK.runSteps + SHOCK.fadeSteps + 1);
});

test('a boss of Sector I keeps its own ring', () => {
  const sim = lateArena('corroded_noir');
  const view = breakPhase(sim, 'corroded_noir');
  expect(earlyShockRings(observeWorld(sim).rings)).toHaveLength(1);
  expect(waves(view.draw(sim))).toHaveLength(0);
});

test('idle telegraph reads reuse immutable empty results across frames', () => {
  const sim = lateArena('white_void');
  const rings = earlyShockRings(observeWorld(sim).rings);
  const attacks = getActiveLiveBossTelegraphs(sim.world);
  expect(rings).toHaveLength(0);
  expect(attacks).toHaveLength(0);
  expect(earlyShockRings(observeWorld(sim).rings)).toBe(rings);
  expect(getActiveLiveBossTelegraphs(sim.world)).toBe(attacks);
  expect(Object.isFrozen(rings)).toBe(true);
  expect(Object.isFrozen(attacks)).toBe(true);
  registerLiveBoss(sim, foe(sim, 'understudy', 9), { zoneId: 'white_void' });
  expect(earlyShockRings(observeWorld(sim).rings)).toBe(rings);
  expect(getActiveLiveBossTelegraphs(sim.world)).toBe(attacks);
  for (const drain of [drainPendingBossAddSpawns, drainPendingBossAttackEffects]) {
    const empty = drain(sim.world);
    expect(empty).toHaveLength(0);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(drain(sim.world)).toBe(empty);
  }
});
