#!/usr/bin/env node
/**
 * Hardware WebGPU / WebGL 2 Stress Profiling Script.
 *
 * Usage:
 *   node scripts/profile-webgpu.mjs [--backend webgpu|webgl2] [--port 4935] [--quality mid] [--url <origin>]
 *
 * Boots the built app (`dist/` via `vite preview` unless `--url` is given), opens the
 * proving arena (`reference`), steps through 0 -> 20 -> 40 -> 60 -> 80 -> 100 enemies,
 * collects `window.__game.bench(20)` metrics at each step, and prints a JSON payload
 * followed by a Markdown summary table.
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const STEPS = [0, 20, 40, 60, 80, 100];
const BENCH_FRAMES = 20;

function parseArgs(argv) {
  const opts = { backend: 'webgl2', port: 4935, quality: 'mid', url: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--backend' && next) {
      opts.backend = next.toLowerCase();
      i++;
    } else if (arg === '--port' && next) {
      opts.port = Number.parseInt(next, 10);
      i++;
    } else if (arg === '--quality' && next) {
      opts.quality = next.toLowerCase();
      i++;
    } else if (arg === '--url' && next) {
      opts.url = next.replace(/\/$/, '');
      i++;
    }
  }
  if (opts.backend !== 'webgpu' && opts.backend !== 'webgl2') {
    throw new Error(`Invalid --backend "${opts.backend}" (expected "webgpu" or "webgl2")`);
  }
  if (!Number.isInteger(opts.port) || opts.port <= 0) {
    throw new Error(`Invalid --port "${opts.port}"`);
  }
  return opts;
}

async function waitForHttp(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function startPreview(port) {
  const child = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const origin = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(origin);
    return {
      origin,
      stop: () => {
        if (!child.killed) child.kill('SIGTERM');
      },
    };
  } catch (err) {
    if (!child.killed) child.kill('SIGTERM');
    throw err;
  }
}

async function ensureStressTab(page) {
  const tabEl = page.locator('[data-testid="dbg-stress-bench"]');
  if (await tabEl.isVisible().catch(() => false)) return;
  await page.keyboard.press('F9');
  const stressTabBtn = page.getByRole('button', { name: /STRESS BENCH/i });
  await stressTabBtn.waitFor({ state: 'visible', timeout: 10_000 });
  await stressTabBtn.click();
  await tabEl.waitFor({ state: 'visible', timeout: 10_000 });
}

/** The browser may have no timer for the graphics card: the report then says so. */
const gpuText = (gpu) =>
  gpu && typeof gpu === 'object'
    ? `${gpu.median.toFixed(2)} ±${(gpu.spread / 2).toFixed(2)}`
    : 'not available';

function formatMarkdownTable(rows) {
  const header = [
    '| Enemies (Target / Alive) | Backend | FPS | P95 CPU (ms) | GPU median ± half spread (ms) | P95 Frame (ms) | Draws | Tris | Scale |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  const body = rows.map(
    (r) =>
      `| ${r.targetEnemies} / ${r.aliveEnemies} | ${r.backend} | ${r.fps.toFixed(1)} | ${r.p95CpuMs.toFixed(2)} | ${gpuText(r.gpuMs)} | ${r.p95FrameMs.toFixed(2)} | ${r.draws} | ${r.tris} | ${Math.round(r.adaptiveScale * 100)}% |`,
  );
  return [...header, ...body].join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const preview = opts.url ? { origin: opts.url, stop: () => {} } : await startPreview(opts.port);
  const launchArgs =
    opts.backend === 'webgpu'
      ? ['--enable-unsafe-webgpu', '--enable-webgpu-developer-features', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', args: launchArgs });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const qs = new URLSearchParams({
      test: '1',
      seed: '7',
      scene: 'reference',
      quality: opts.quality,
    });
    if (opts.backend === 'webgl2') qs.set('forceWebGL', '1');

    await page.goto(`${preview.origin}/?${qs.toString()}`);
    await page.waitForFunction(
      () => window.__game && (window.__game.ready || window.__game.error !== null),
      null,
      { timeout: 180_000 },
    );
    const bootError = await page.evaluate(() => window.__game?.error ?? null);
    if (bootError) throw new Error(`Game boot failed: ${bootError}`);

    await ensureStressTab(page);
    await page.locator('[data-testid="stress-reset-btn"]').click();

    const rows = [];
    for (const target of STEPS) {
      if (target > 0) {
        await ensureStressTab(page);
        await page.locator('[data-testid="stress-burst-btn"]').click();
      }
      const closeBtn = page.locator('[data-testid="stress-close-overlay"]');
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      }

      const sample = await page.evaluate(async (frames) => {
        const g = window.__game;
        g.step(12);
        await g.frame();
        await g.frame();
        const result = await g.bench(frames);
        const snap = g.snapshot();
        return { result, snap };
      }, BENCH_FRAMES);

      const meanFrameMs = Math.max(0.001, sample.result.frameMs.mean);
      rows.push({
        targetEnemies: target,
        aliveEnemies: sample.snap.enemies ?? target,
        backend: sample.snap.backend ?? opts.backend,
        fps: Number((1000 / meanFrameMs).toFixed(1)),
        p95CpuMs: Number(sample.result.cpuMs.p95.toFixed(2)),
        gpuMs: sample.result.gpuMs ?? 'not available',
        p95FrameMs: Number(sample.result.frameMs.p95.toFixed(2)),
        draws: sample.result.drawCalls,
        tris: sample.result.triangles,
        adaptiveScale: sample.result.adaptiveScale,
        geometries: sample.result.counts?.geometries ?? null,
        textures: sample.result.counts?.textures ?? null,
      });
    }

    const report = {
      requestedBackend: opts.backend,
      quality: opts.quality,
      benchFrames: BENCH_FRAMES,
      steps: rows,
    };
    console.log(JSON.stringify(report, null, 2));
    console.log(`\n${formatMarkdownTable(rows)}\n`);
  } finally {
    await browser?.close();
    preview.stop();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
