#!/usr/bin/env node
// Downloads exactly the ids listed in assets-src/manifest.json into assets-src/raw/ (gitignored).
// Hosts: github.com (KayKit-Game-Assets repos only), ambientcg.com, api.polyhaven.com and dl.polyhaven.org.
// robots.txt of polyhaven.com and ambientcg.com were re-read on 2026-12-18: no rule against AI agents.
// Re-runnable: existing files are skipped.
// Needs: git and unzip on the PATH. One request at a time, about 1 s apart (skill assets-sourcing).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = path.join(root, 'assets-src', 'raw');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets-src', 'manifest.json'), 'utf8'));
const UA = 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAPS = ['Color', 'NormalGL', 'Roughness', 'AmbientOcclusion', 'Metalness', 'Displacement'];

async function fetchKaykit() {
  for (const [repo, pack] of Object.entries(manifest.kaykit.packs)) {
    const out = path.join(rawDir, 'kaykit', repo);
    const wanted = [...pack.files, 'LICENSE.txt'];
    if (wanted.every((f) => fs.existsSync(path.join(out, f)))) {
      console.log(`skip ${repo} (present)`);
      continue;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-kaykit-'));
    try {
      console.log(`clone ${repo}`);
      execFileSync(
        'git',
        [
          'clone',
          '--depth',
          '1',
          '-q',
          `https://github.com/KayKit-Game-Assets/${repo}`,
          path.join(tmp, repo),
        ],
        { stdio: 'inherit' },
      );
      const lic = fs.readFileSync(path.join(tmp, repo, 'LICENSE.txt'), 'utf8');
      if (!/Creative Commons Zero|CC0/i.test(lic))
        throw new Error(`${repo}: LICENSE.txt does not say CC0, stop and tell the owner`);
      fs.mkdirSync(out, { recursive: true });
      fs.copyFileSync(path.join(tmp, repo, 'LICENSE.txt'), path.join(out, 'LICENSE.txt'));
      for (const f of pack.files) fs.copyFileSync(path.join(tmp, repo, pack.dir, f), path.join(out, f));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    await sleep(1000);
  }
}

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

async function fetchAmbientCg() {
  for (const [surface, s] of Object.entries(manifest.surfaces)) {
    const id = s.ambientcg;
    const res = s.res ?? manifest.ambientcgResolution;
    const out = path.join(rawDir, 'ambientcg', id);
    const want = MAPS.map((m) => path.join(out, `${id}_${res}_${m}.jpg`));
    // Metalness, AO and Displacement do not exist in every set: a marker file records that the zip was unpacked.
    if (fs.existsSync(path.join(out, `.done_${res}_disp`))) {
      console.log(`skip ${surface} ${id} (present)`);
      continue;
    }
    console.log(`fetch ${surface} ${id}`);
    const meta = await (await get(`https://ambientcg.com/api/v3/assets?id=${id}&include=downloads`)).json();
    await sleep(1000);
    const dl = meta.assets?.[0]?.downloads?.find((d) => d.attributes === res);
    if (!dl) throw new Error(`${id}: no ${res} download`);
    const buf = Buffer.from(await (await get(dl.url)).arrayBuffer());
    fs.mkdirSync(out, { recursive: true });
    const zip = path.join(out, `${id}_${res}.zip`);
    fs.writeFileSync(zip, buf);
    // Only the maps the game uses; DirectX normals and the rest are never extracted.
    try {
      execFileSync('unzip', ['-o', '-q', zip, ...MAPS.map((m) => `*_${m}.jpg`), '-d', out], {
        stdio: 'inherit',
      });
    } catch (e) {
      // unzip exits 11 when a pattern matches nothing (for example a set without Metalness): fine.
      if (e.status !== 11) throw e;
    }
    fs.rmSync(zip);
    if (!fs.existsSync(want[0]) || !fs.existsSync(want[1]))
      throw new Error(`${id}: Color or NormalGL missing`);
    fs.writeFileSync(path.join(out, `.done_${res}_disp`), `${new Date().toISOString()}\n`);
    await sleep(1000);
  }
}

const md5 = (buf) => createHash('md5').update(buf).digest('hex');

/** Downloads one file listed by api.polyhaven.com/files and checks its md5. Skips files already on disk. */
async function polyFile(entry, dst) {
  if (fs.existsSync(dst) && md5(fs.readFileSync(dst)) === entry.md5) return;
  const buf = Buffer.from(await (await get(entry.url)).arrayBuffer());
  if (md5(buf) !== entry.md5) throw new Error(`${entry.url}: md5 mismatch`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, buf);
  await sleep(1000);
}

async function fetchPolyHavenModels() {
  for (const [pid, p] of Object.entries(manifest.polyhaven?.props ?? {})) {
    const out = path.join(rawDir, 'polyhaven', p.ph);
    if (fs.existsSync(path.join(out, '.done'))) {
      console.log(`skip prop ${pid} ${p.ph} (present)`);
      continue;
    }
    console.log(`fetch prop ${pid} <- ${p.ph}`);
    const files = await (await get(`https://api.polyhaven.com/files/${p.ph}`)).json();
    await sleep(1000);
    const g = files.gltf?.['1k']?.gltf;
    if (!g) throw new Error(`${p.ph}: no 1k gltf`);
    await polyFile(g, path.join(out, `${p.ph}.gltf`));
    for (const [rel, entry] of Object.entries(g.include)) await polyFile(entry, path.join(out, rel));
    fs.writeFileSync(path.join(out, '.done'), `${new Date().toISOString()}\n`);
  }
}

async function fetchPolyHavenHdri() {
  const h = manifest.polyhaven?.hdri;
  if (!h) return;
  const out = path.join(rawDir, 'polyhaven', 'hdri');
  const dst = path.join(out, `${h.id}_${h.res}.hdr`);
  console.log(`fetch hdri ${h.id}`);
  const files = await (await get(`https://api.polyhaven.com/files/${h.id}`)).json();
  await sleep(1000);
  await polyFile(files.hdri[h.res].hdr, dst);
}

await fetchKaykit();
await fetchAmbientCg();
await fetchPolyHavenModels();
await fetchPolyHavenHdri();
console.log('fetch done');
