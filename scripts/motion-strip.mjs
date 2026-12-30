#!/usr/bin/env node
/**
 * Judges MOTION without a graphics card: plays the game's own clips, layers and bodies step by step and writes, per take,
 * a strip of 12 moments and a film at true speed.
 *   node scripts/motion-strip.mjs <folder> [take ...] [--turn=1.2] [--size=300] [--no-film]
 * Without a take it plays all of them; the takes are in scripts/motion/takes.ts, or in the file named with --from=. Marks on the floor lie half a metre apart:
 * a planted foot has to stay on its mark.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const flag = (name, otherwise) =>
  Number(args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise);
const [out, ...wanted] = args.filter((a) => !a.startsWith('--'));
if (!out) throw new Error('Name a folder for the pictures');
const size = flag('size', 300);
const from = args.find((a) => a.startsWith('--from='))?.slice(7) ?? '/scripts/motion/takes.ts';
globalThis.self ??= globalThis;
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  cacheDir: join('/tmp', `motion-strip-${process.pid}`),
  logLevel: 'error',
});
try {
  const { TAKES } = await server.ssrLoadModule(from);
  const { draw } = await server.ssrLoadModule('/scripts/motion/raster.ts');
  await mkdir(out, { recursive: true });
  for (const [name, take] of Object.entries(TAKES)) {
    if (wanted.length && !wanted.some((w) => name.startsWith(w))) continue;
    const frames = [];
    const { steps, metres = 2.6, turn = 1.1, high = 0.16, strip } = take;
    const show = await take.make();
    const cam = { turn: flag('turn', turn), high: flag('high', high), metres };
    // The camera glides after the figure, so that starts and stops stay visible.
    let eye = null;
    for (let i = 0; i < steps; i++) {
      const { bodies, x, z } = show(i);
      eye = eye ? { x: eye.x + (x - eye.x) * 0.25, z: eye.z + (z - eye.z) * 0.25 } : { x, z };
      if (i % 2 === 0 || strip?.includes(i)) frames[i] = draw(bodies(), size, { ...cam, ...eye });
    }
    const [first, last] = [strip?.[0] ?? 0, strip?.at(-1) ?? steps - 1];
    const moments = Array.from(
      { length: 12 },
      (_, k) => Math.round((first + ((last - first) * k) / 11) / 2) * 2,
    ).map((i) => Math.min(i, (steps - 1) & ~1));
    const cells = moments.map((i, k) => ({
      input: Buffer.from(frames[i]),
      raw: { width: size, height: size, channels: 1 },
      left: (k % 6) * size,
      top: Math.floor(k / 6) * size,
    }));
    await sharp({ create: { width: size * 6, height: size * 2, channels: 3, background: '#111' } })
      .composite(cells)
      .png()
      .toFile(join(out, `${name}.png`));
    if (!args.includes('--no-film')) {
      const raw = join(out, `${name}.raw`);
      await writeFile(raw, Buffer.concat(frames.filter((_, i) => i % 2 === 0).map((f) => Buffer.from(f))));
      const film = [
        '-v',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'gray',
        '-s',
        `${size}x${size}`,
        '-r',
        '30',
      ];
      spawnSync(
        'ffmpeg',
        [...film, '-i', raw, '-pix_fmt', 'yuv420p', '-crf', '20', join(out, `${name}.mp4`)],
        {
          stdio: 'inherit',
        },
      );
      await rm(raw);
    }
    console.log(`${name}: ${steps} steps, moments ${moments.join(' ')}`);
  }
} finally {
  await server.close();
}
