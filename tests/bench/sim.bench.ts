import { expect, test } from 'vitest';
import { type Actions, noActions } from '../../src/sim/actions';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { buildLevel } from '../../src/sim/level';
import type { EnemyKind } from '../../src/sim/level/schema';
import { step } from '../../src/sim/step';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { Enemy, Player } from '../../src/sim/traits';

const KINDS: EnemyKind[] = ['standin', 'standin', 'runner', 'drone', 'drone', 'enforcer', 'heretic'];

function invulnerable(sim: SimInternal): void {
  const P = sim.player?.get(Player);
  if (sim.player && P) sim.player.set(Player, { ...P, iframes: 1e9 });
}

function meanMs<K extends string>(
  results: { get(name: K): { latency?: { mean: number } } | undefined },
  name: K,
): number {
  const mean = results.get(name)?.latency?.mean;
  if (mean === undefined) throw new Error(`Missing benchmark result: ${name}`);
  return mean;
}

function crowd(count: number): { sim: SimInternal; a: Actions } {
  const sim = createSim({ seed: 11, scene: 'reference' }) as SimInternal;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const d = 3 + (i % 8);
    spawnEnemy(sim, KINDS[i % KINDS.length] as EnemyKind, 12 + Math.sin(ang) * d, 12 + Math.cos(ang) * d, {
      pack: 1,
      elite: false,
      level: 60,
      awake: true,
    });
  }
  invulnerable(sim);
  const a = noActions();
  a.attack = true;
  return { sim, a };
}

function awakeSector(): { sim: SimInternal; a: Actions } {
  const sim = createSim({ seed: 11, scene: 'stacks', depth: 5 }) as SimInternal;
  for (const e of sim.world.query(Enemy)) {
    const E = e.get(Enemy);
    if (E) e.set(Enemy, { ...E, awake: true, state: 'chase' });
  }
  invulnerable(sim);
  return { sim, a: noActions() };
}

test('sim step cost (60fps < 4ms target)', async ({ bench }) => {
  const small = crowd(30);
  const pack = crowd(50);
  const big = crowd(120);
  const sector = awakeSector();
  let t = 0;
  const drive = (s: { sim: SimInternal; a: Actions }) => () => {
    t++;
    s.a.moveX = Math.sin(t / 40);
    s.a.moveZ = Math.cos(t / 40);
    s.a.aimX = 12 + Math.sin(t / 10) * 4;
    s.a.aimZ = 12 + Math.cos(t / 10) * 4;
    step(s.sim, s.a);
  };
  const r = await bench.compare(
    bench('step, 30 awake enemies', drive(small)),
    bench('step, 50 awake enemies', drive(pack)),
    bench('step, 120 awake enemies (combat crowd)', drive(big)),
    bench('step, stacks depth 5 full sector awake', drive(sector)),
  );
  // Budget (GAME.md): all sim work for one fixed 60 Hz step well under 4 ms.
  expect(meanMs(r, 'step, 50 awake enemies')).toBeLessThan(4); // spec combat-fairness, attacker limit
  expect(meanMs(r, 'step, 120 awake enemies (combat crowd)')).toBeLessThan(4);
  expect(meanMs(r, 'step, stacks depth 5 full sector awake')).toBeLessThan(4);
  for (const s of [small, pack, big, sector]) destroySim(s.sim);
});

test('sector generation (< 100ms target)', async ({ bench }) => {
  let seedOffset = 0;
  const nextSeed = () => 100 + (seedOffset++ % 5);
  // Warm up each generator path before measuring steady-state latency.
  buildLevel('tenement', 1, 0);
  buildLevel('foundry', 1, 0);
  buildLevel('stacks', 1, 10);

  const r = await bench.compare(
    bench('generate, tenement', () => {
      buildLevel('tenement', nextSeed(), 0);
    }),
    bench('generate, foundry', () => {
      buildLevel('foundry', nextSeed(), 0);
    }),
    bench('generate, stacks depth 10', () => {
      buildLevel('stacks', nextSeed(), 10);
    }),
  );
  expect(meanMs(r, 'generate, tenement')).toBeLessThan(100);
  expect(meanMs(r, 'generate, foundry')).toBeLessThan(100);
  expect(meanMs(r, 'generate, stacks depth 10')).toBeLessThan(100);
});
