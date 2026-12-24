/**
 * Step time of the fullest floors the generator makes, with every enemy awake (Collex-164.4.3).
 *
 * The Stacks are the only scene that reaches the spawn cap of 600; the game keeps their scene id for the
 * finale and Debug previews. A campaign floor holds at most 200. Each sample is one step of a fight that
 * goes on.
 *
 * The simulation is bundled first, as players get it. Vitest puts a getter in front of every imported
 * function, and with 600 enemies that costs more than the step itself (7.6 ms instead of 2.4 ms).
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { beforeAll, expect, test } from 'vitest';

/** GAME.md, Performance: all work of one step. */
const BUDGET_MS = 4;
const WARM_UP = 300;
const STEPS = 900;

type Floors = typeof import('./fixtures/cappedSector');

async function bundled(): Promise<Floors> {
  const outDir = await mkdtemp(join(process.cwd(), 'node_modules/.cache-capped-sector-'));
  try {
    await build({
      configFile: false,
      logLevel: 'error',
      build: {
        outDir,
        ssr: join(import.meta.dirname, 'fixtures/cappedSector.ts'),
        rolldownOptions: { output: { entryFileNames: 'floors.mjs' } },
      },
      ssr: { noExternal: true },
    });
    return (await import(/* @vite-ignore */ pathToFileURL(join(outDir, 'floors.mjs')).href)) as Floors;
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}

let floors: Floors;
beforeAll(async () => {
  floors = await bundled();
});

// One floor at a time, as in the game: two of them in memory slow each other down by a fifth.
test.each([
  ['spawn cap', 'stacks', 1, 600],
  ['full campaign floor', 'foundry', 0, 180],
] as const)('%s, all awake: one step stays inside the budget', async (name, scene, depth, least) => {
  const floor = floors.fullFloor(scene, depth);
  expect(floor.awake()).toBeGreaterThanOrEqual(least);
  // Steps before the engine has compiled the hot code are a third slower; play is past them in seconds.
  for (let i = 0; i < WARM_UP; i++) floor.drive();
  const steps: number[] = [];
  for (let i = 0; i < STEPS; i++) {
    const from = performance.now();
    floor.drive();
    steps.push(performance.now() - from);
  }
  steps.sort((x, y) => x - y);
  const at = (share: number) => (steps[Math.floor(STEPS * share)] as number).toFixed(2);
  const mean = (steps.reduce((x, y) => x + y) / STEPS).toFixed(2);
  console.log(
    `${name}: ${floor.awake()} awake, ms per step: mean ${mean}, median ${at(0.5)}, p99 ${at(0.99)}`,
  );
  // The median: other programs on the machine add spikes to single steps, not to half of them.
  expect(Number(at(0.5))).toBeLessThan(BUDGET_MS);
  // The floor was still full at the end, so every sample measured the full load.
  expect(floor.awake()).toBeGreaterThan(least * 0.9);
});
