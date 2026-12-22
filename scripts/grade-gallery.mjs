/** Run against a production preview with node scripts/grade-gallery.mjs <output-directory>. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { SECTORS, TILESET_IDS } from '../src/game/view/level/tilesets.ts';

const dir = process.argv[2];
if (!dir) throw Error('Provide a directory for the captures');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const rows = [];
async function capture(id, grade) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  try {
    const scene = SECTORS.some((s) => s.hub === id) ? 'hub' : 'sector';
    const query = new URLSearchParams({
      test: '1',
      seed: '7',
      scene,
      tileset: id,
      forceWebGL: '1',
      quality: 'mid',
      grade: String(grade),
    });
    await page.goto(`http://localhost:${process.env.PORT || 4173}/?${query}`);
    await page.waitForFunction(() => window.__game?.ready || window.__game?.error, null, { timeout: 90000 });
    const state = await page.evaluate(async () => {
      const g = window.__game;
      if (g.error) throw Error(g.error);
      await g.setCamera('hero');
      await g.frame();
      const { tick, backend, scene, drawCalls, triangles } = g.snapshot();
      return { tick, backend, scene, drawCalls, triangles };
    });
    if (state.backend !== 'webgl2') throw Error('WebGL 2 required');
    const file = `${id}-${grade}.png`;
    const png = await page.screenshot({
      path: `${dir}/${file}`,
      style: '.hud {visibility:hidden!important}',
    });
    const pixels = await sharp(png).greyscale().raw().toBuffer();
    let sum = 0,
      lo = 0,
      hi = 0;
    for (const v of pixels) {
      sum += v;
      if (v <= 2) lo++;
      if (v >= 253) hi++;
    }
    const row = {
      id,
      grade,
      file,
      ...state,
      mean: sum / pixels.length,
      clipped: (100 * hi) / pixels.length,
      crushed: (100 * lo) / pixels.length,
    };
    rows.push(row);
    console.log(JSON.stringify(row));
    writeFileSync(`${dir}/measurements.json`, JSON.stringify(rows, null, 2));
  } finally {
    await page.close();
  }
}
try {
  for (const id of TILESET_IDS) {
    await capture(id, 0);
    await capture(id, 1);
  }
  const cards = rows.map(
    (r) =>
      `<figure><img alt="${r.id}" src="${r.file}"><figcaption>${r.grade ? 'After' : 'Before'} · Mean ${r.mean.toFixed(2)} · Clipped ${r.clipped.toFixed(2)}% · Crushed ${r.crushed.toFixed(2)}%</figcaption></figure>`,
  );
  writeFileSync(
    `${dir}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>Tileset grades</title><style>body{background:#12151a;color:#eee;font:16px system-ui;margin:3vw}section{display:flex;gap:12px}figure{margin:0;flex:1}img{width:100%}figcaption{color:#abd}</style><h1>Tileset grades</h1><p>Seed 7 · Hero camera · WebGL 2 · Mid quality · HUD hidden · <a style="color:#acf" href="measurements.json">Measurements</a></p>${TILESET_IDS.map((id, i) => `<h2>${id}</h2><section>${cards.slice(2 * i, 2 * i + 2).join('')}</section>`).join('')}`,
  );
} finally {
  await browser.close();
}
