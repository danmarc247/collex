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
import { expect, test } from 'vitest';

/** GAME.md, Performance: all work of one step. */
const BUDGET_MS = 4;
const WARM_UP = 300;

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

test('a sector at the spawn cap, all awake, stays inside the step budget', async ({ bench }) => {
  const { fullFloor, MAX_SPAWNS } = await bundled();
  const capped = fullFloor('stacks', 1);
  const campaign = fullFloor('foundry', 0);
  expect(capped.awake()).toBe(MAX_SPAWNS);
  expect(campaign.awake()).toBeGreaterThanOrEqual(180);
  // Steps before the engine has compiled the hot code are a third slower; play is past them in seconds.
  for (let i = 0; i < WARM_UP; i++) for (const floor of [capped, campaign]) floor.drive();
  const names = ['step, 600 awake (spawn cap)', 'step, full campaign floor awake'] as const;
  const r = await bench.compare(bench(names[0], capped.drive), bench(names[1], campaign.drive));
  for (const name of names) {
    const latency = r.get(name)?.latency;
    if (!latency) throw new Error(`no result: ${name}`);
    const { mean, p50, p99, max, samplesCount } = latency;
    console.log(name, { samplesCount, mean, p50, p99, max });
    // The median: other programs on the machine add spikes to single steps, not to half of them.
    expect(p50, name).toBeLessThan(BUDGET_MS);
  }
  // The floor was still full at the end, so every sample measured the full load.
  expect(capped.awake()).toBeGreaterThan(MAX_SPAWNS * 0.9);
});
