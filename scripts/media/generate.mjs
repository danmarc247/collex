/**
 * Renders raw candidates, one job at a time behind the lock of the graphics card. They stay outside the repository.
 *   COLLEX_MEDIA=<Windows dir> COLLEX_GPU_LOCK=<lock> node scripts/media/generate.mjs still <place> [seedOffset]...
 *   ... generate.mjs batch <place1> <place2> ...
 *   ... generate.mjs edit <place> <startPng> <prompt> [seedOffset]
 *   ... generate.mjs ltx <place> [seedOffset]          starts from <home>/start/<place>.png
 *   ... generate.mjs minimax <place> [seedOffset]      starts from <home>/start/<place>.png
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { FILMS } from './films.data.mjs';
import { edit, ltxLoop, minimaxLoop, still, stillBatch } from './graphs.mjs';
import { PICTURES } from './pictures.data.mjs';

const [kind, place, ...rest] = process.argv.slice(2);
const home = process.env.COLLEX_MEDIA;
const lock = process.env.COLLEX_GPU_LOCK;
const tool = process.env.AILAB_TOOL ?? '/mnt/c/Users/User/Documents/AILAB/asset-toolchain/ailab.py';

async function runLocked(name, args) {
  for (let attempt = 1; attempt <= 12; attempt++) {
    const begun = Date.now();
    const run = spawnSync('flock', [lock, 'python3', '-B', tool, ...args], {
      cwd: home,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    });
    const combined = `${run.stdout}\n${run.stderr}`;
    writeFileSync(path.join(home, 'graphs', `${name}.log`), combined);
    if (run.status === 0) return { ok: true, seconds: Math.round((Date.now() - begun) / 1000) };
    const busy = run.status === 75 || /all gpu slots occupied|WinError 10054|forcibly closed/i.test(combined);
    if (busy && attempt < 12) {
      console.warn(name, `gpu slot busy (attempt ${attempt}/12), waiting 15s outside flock`);
      await sleep(15_000);
      continue;
    }
    console.error(name, 'exit', run.status, combined.slice(-800));
    return { ok: false, status: run.status ?? 1 };
  }
  return { ok: false, status: 75 };
}

function findAssetDir(name) {
  const assetsRoot = path.join(home, 'assets');
  const matches = readdirSync(assetsRoot)
    .filter((d) => d === name || d.startsWith(`${name}-`))
    .sort();
  if (matches.length === 0) throw new Error(`no asset directory matching ${name} in ${assetsRoot}`);
  return path.join(assetsRoot, matches[matches.length - 1]);
}

function collectOutputs(made) {
  return readdirSync(made, { recursive: true })
    .map(String)
    .filter((f) => /outputs.*\.(png|mp4|webm)$/i.test(f))
    .sort();
}

if (kind === 'batch') {
  const places = [place, ...rest].filter((p) => PICTURES[p]);
  if (!home || !lock || places.length === 0)
    throw new Error('usage: generate.mjs batch <place1> <place2> ...');
  const todo = places.filter((p) => {
    const out = path.join(home, 'raw', 'still', p, String(PICTURES[p].seed));
    return !(existsSync(out) && readdirSync(out).some((f) => f.endsWith('.png')));
  });
  if (todo.length === 0) {
    console.log('batch cached:', places.join(','));
    process.exit(0);
  }
  const count = 2;
  const items = todo.map((p) => ({ place: p, prompt: PICTURES[p].prompt, seed: PICTURES[p].seed }));
  const name = `batch-${todo[0]}-${todo.length}`.replaceAll('_', '-');
  const graph = stillBatch(items, { count });
  mkdirSync(path.join(home, 'graphs'), { recursive: true });
  writeFileSync(path.join(home, 'graphs', `${name}.json`), JSON.stringify(graph, null, 1));
  const res = await runLocked(name, [
    'forge',
    'run',
    'comfy-workflow',
    '--asset',
    name,
    '--input',
    `graph=graphs/${name}.json`,
    '--json',
  ]);
  if (!res.ok) process.exit(res.status);
  const made = findAssetDir(name);
  const files = collectOutputs(made);
  if (files.length !== todo.length * count) {
    throw new Error(`expected ${todo.length * count} files, got ${files.length}`);
  }
  for (let i = 0; i < todo.length; i++) {
    const p = todo[i];
    const out = path.join(home, 'raw', 'still', p, String(PICTURES[p].seed));
    mkdirSync(out, { recursive: true });
    for (let k = 0; k < count; k++) {
      const f = files[i * count + k];
      cpSync(path.join(made, f), path.join(out, `cand_${k + 1}.png`));
    }
  }
  rmSync(made, { recursive: true, force: true });
  console.log(name, files.length, 'files', res.seconds, 's');
  process.exit(0);
}

const isFilm = kind === 'ltx' || kind === 'minimax';
const table = isFilm ? FILMS : PICTURES;
if (!home || !lock || !['still', 'edit', 'ltx', 'minimax'].includes(kind) || !table[place]) {
  throw new Error('usage: generate.mjs <still|batch|edit|ltx|minimax> <place> [...]');
}

if (kind === 'edit') {
  const [srcPng, prompt, offStr = '100'] = rest;
  const seed = table[place].seed + Number(offStr);
  const name = `edit-${place}-${seed}`.replaceAll('_', '-');
  const out = path.join(home, 'raw', 'edit', place, String(seed));
  const graph = edit({ prompt, seed, image: path.basename(srcPng) });
  mkdirSync(path.join(home, 'graphs'), { recursive: true });
  writeFileSync(path.join(home, 'graphs', `${name}.json`), JSON.stringify(graph, null, 1));
  const res = await runLocked(name, [
    'forge',
    'run',
    'comfy-workflow',
    '--asset',
    name,
    '--input',
    `graph=graphs/${name}.json`,
    '--input',
    `media=${path.relative(home, srcPng)}`,
    '--json',
  ]);
  if (!res.ok) process.exit(res.status);
  const made = findAssetDir(name);
  const files = collectOutputs(made);
  mkdirSync(out, { recursive: true });
  for (let idx = 0; idx < files.length; idx++) {
    cpSync(path.join(made, files[idx]), path.join(out, `edit_${String(idx + 1).padStart(2, '0')}.png`));
  }
  rmSync(made, { recursive: true, force: true });
  console.log(name, files.length, 'files', res.seconds, 's');
  process.exit(0);
}

const offsets = rest.length ? rest.map(Number) : [0];
for (const offset of offsets) {
  const row = table[place];
  const seed = row.seed + offset;
  const name = `${kind}-${place}-${seed}`.replaceAll('_', '-');
  const out = path.join(home, 'raw', kind, place, String(seed));
  if (existsSync(out) && readdirSync(out).some((f) => /\.(png|mp4|webm)$/i.test(f))) {
    console.log(name, 'cached');
    continue;
  }
  const start = path.join(home, 'start', `${place}.png`);
  let graph;
  if (kind === 'still') graph = still({ ...row, seed });
  else if (kind === 'ltx') graph = ltxLoop({ ...row, seed, image: `${place}.png` });
  else graph = minimaxLoop({ ...row, seed, image: `${place}.png` });

  mkdirSync(path.join(home, 'graphs'), { recursive: true });
  writeFileSync(path.join(home, 'graphs', `${name}.json`), JSON.stringify(graph, null, 1));
  const media = isFilm ? ['--input', `media=${path.relative(home, start)}`] : [];
  const res = await runLocked(name, [
    'forge',
    'run',
    'comfy-workflow',
    '--asset',
    name,
    '--input',
    `graph=graphs/${name}.json`,
    ...media,
    '--json',
  ]);
  if (!res.ok) {
    process.exitCode = res.status;
    continue;
  }
  const made = findAssetDir(name);
  const files = collectOutputs(made);
  mkdirSync(out, { recursive: true });
  for (let idx = 0; idx < files.length; idx++) {
    const ext = path.extname(files[idx]).toLowerCase();
    const targetName =
      ext === '.mp4' || ext === '.webm'
        ? `raw${ext}`
        : `${isFilm ? 'frame' : 'cand'}_${String(idx + 1).padStart(4, '0')}${ext}`;
    cpSync(path.join(made, files[idx]), path.join(out, targetName));
  }
  rmSync(made, { recursive: true, force: true });
  console.log(name, files.length, 'files', res.seconds, 's');
}
