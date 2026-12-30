#!/usr/bin/env node
/**
 * Measures the rarity table: boss times, survival and useful finds, by level, weapon and calibration.
 *
 *   node scripts/rarity-sim.ts                                 4 weapons, 6 seeds
 *   node scripts/rarity-sim.ts --seeds 7,11                    two seeds only
 *   node scripts/rarity-sim.ts --no-fights                     finds and character sheets only, in seconds
 *   node scripts/rarity-sim.ts --report --out <folder>         print the tables of a finished run again
 *
 * Every weapon and seed is one slice in its own process, about a minute; `--jobs` run side by
 * side. To compare another table, add an arm in `scaling/rarity/arms.ts`; all arms see the same finds. The exit code is 1 only
 * when a slice breaks: a missed gate is a result.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Slice } from '../tests/unit/playthrough/scaling/rarity/slice.ts';
import { report } from './lib/rarityReport.ts';

const TEST = 'tests/unit/playthrough/scaling/rarity/rarity.measure.test.ts';

const { values } = parseArgs({
  options: {
    arms: { type: 'string', default: 'current' },
    weapons: { type: 'string', default: 'halberd,baton,shotgun,rifle' },
    seeds: { type: 'string', default: '7,11,23,31,47,59' },
    jobs: { type: 'string', default: '6' },
    out: { type: 'string', default: join(homedir(), '.cache/collex/rarity-sim') },
    'no-fights': { type: 'boolean', default: false },
    report: { type: 'boolean', default: false },
  },
});
const out = resolve(values.out);

function runSlice(slice: string): Promise<boolean> {
  const env = {
    ...process.env,
    RARITY_SLICE: slice,
    RARITY_ARMS: values.arms,
    RARITY_OUT: out,
    RARITY_FIGHTS: values['no-fights'] ? '0' : '1',
  };
  const started = Date.now();
  return new Promise((done) => {
    const child = spawn('npx', ['vitest', 'run', TEST, '--maxWorkers=1'], { env });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.stderr.on('data', (d) => (text += d));
    child.on('close', (code) => {
      console.error(
        `${slice}: ${code === 0 ? 'done' : 'BROKEN'} in ${Math.round((Date.now() - started) / 1000)} s`,
      );
      if (code !== 0) console.error(text);
      done(code === 0);
    });
  });
}

const slices = values.weapons.split(',').flatMap((w) => values.seeds.split(',').map((s) => `${w}:${s}`));
mkdirSync(out, { recursive: true });
if (!values.report) {
  const queue = [...slices];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      if (!(await runSlice(next))) process.exitCode = 1;
  };
  await Promise.all(Array.from({ length: Number(values.jobs) }, worker));
}
const wanted = new Set(slices.map((s) => `${s.replace(':', '-')}.json`));
const found = readdirSync(out).filter((f) => wanted.has(f));
const text = report(found.map((f): Slice => JSON.parse(readFileSync(join(out, f), 'utf8'))));
writeFileSync(join(out, 'report.md'), `${text}\n`);
console.log(text);
