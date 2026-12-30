// Plays versions of entrance sounds in the game's own mixer over the running ambience of their Zone.
//   node assets-src/sounds/entrance/mix.mjs OUT VERSIONS_DIR FILE:ZONE:THEME:DEPTH ...
// Writes FILE.mix.f32 (everything) and FILE.bed.f32 (the same without the entrance), 48 kHz stereo. The entrance
// begins after 6 s, its sound 0.7 s later, and play goes on after 10 s.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out, versions, ...jobs] = process.argv.slice(2);
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  cacheDir: 'node_modules/.cache/entrance-vite',
  optimizeDeps: { noDiscovery: true },
});
await server.listen();
const browser = await chromium.launch();
try {
  const one = async (job) => {
  const page = await browser.newPage();
  await page.route('**/test-sounds', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.route('**/version/*', (r) =>
    r.fulfill({ contentType: 'audio/ogg', body: readFileSync(`${versions}/${r.request().url().split('/').pop()}`) }),
  );
  await page.goto(`${server.resolvedUrls.local[0]}test-sounds`);
  await page.exposeFunction('save', (name, data) => writeFileSync(`${out}/${name}.f32`, Buffer.from(data, 'base64')));
    const [file, zone, theme, depth] = job.split(':');
    const note = await page.evaluate(
      async ({ file, zone, theme, depth }) => {
        const { ZZFX } = await import('/node_modules/zzfx/ZzFX.js');
        const { AudioEngineCore } = await import('/src/engine/audio/engine.ts');
        const { AUDIO_TUNING } = await import('/src/engine/audio/layers.ts');
        const { createSampleBank } = await import('/src/engine/audio/samples/bank.ts');
        const name = file.replace(/_[a-z0-9]\.ogg$/, '');
        const def = { group: 'entrance', scope: 'core', variants: 1, gain: 1, stereo: true, pitchVar: 0 };
        const render = async (heard) => {
          const ctx = new OfflineAudioContext(2, 48000 * 12, 48000);
          const comp = new DynamicsCompressorNode(ctx, {
            ...{ threshold: AUDIO_TUNING.limiterDb, ratio: 20, attack: 0.002, release: 0.15, knee: 0 },
          });
          const bank = createSampleBank({
            context: ctx,
            table: { [name]: def },
            read: async () => (await fetch(`/version/${file}`)).arrayBuffer(),
          });
          const engine = new AudioEngineCore({
            ctx,
            build: (...p) => ZZFX.buildSamples(...p),
            buildRate: ZZFX.sampleRate,
            samples: bank,
            limiter: {
              connectFrom: (s) => s.connect(comp),
              connectTo: (d) => comp.connect(d),
              dispose: () => comp.disconnect(),
            },
          });
          engine.setScene(theme, Number(depth), [], zone);
          await engine.unlock();
          while (bank.stats().loading) await new Promise((r) => setTimeout(r, 10));
          if (bank.stats().decoded !== 1 || !bank.pick(name)) throw Error(`Missing ${file}`);
          const mix = { zones: { street: 1 }, combat: 0.4, compliance: 0.2, friction: 0.1, menu: false, bossDistance: 9 };
          const listener = { tick: 0, azimuth: 0.78, x: 0, z: 0 };
          engine.settle(listener, mix);
          let reduction = 0;
          const steps = [];
          for (let frame = 1; frame < 700; frame++)
            steps.push(
              ctx.suspend(frame / 60).then(() => {
                listener.tick = frame;
                mix.entrance = frame >= 360 && frame < 600;
                engine.update(listener, mix, 1 / 60);
                if (heard && frame === 402 && !engine.play(name, null)) throw Error(`Not played: ${name}`);
                if (frame > 180) reduction = Math.max(reduction, -comp.reduction);
                return ctx.resume();
              }),
            );
          const result = await ctx.startRendering();
          await Promise.all(steps);
          if (engine.errors) throw Error(`${engine.errors} errors in the engine`);
          engine.dispose();
          return { result, reduction };
        };
        const takes = await Promise.all([true, false].map(render));
        for (const [i, { result, reduction }] of takes.entries()) {
          const heard = i === 0;
          const both = new Float32Array(result.length * 2);
          for (const c of [0, 1]) result.getChannelData(c).forEach((v, i) => void (both[i * 2 + c] = v));
          const bytes = new Uint8Array(both.buffer);
          let str = '';
          for (let i = 0; i < bytes.length; i += 16384) str += String.fromCharCode(...bytes.subarray(i, i + 16384));
          await window.save(`${file}.${heard ? 'mix' : 'bed'}`, btoa(str));
          if (heard) globalThis.reduction = reduction;
        }
        return `limiter ${globalThis.reduction.toFixed(1)} dB`;
      },
      { file, zone, theme, depth },
    );
    console.log(file, note);
    await page.close();
  };
  // Four versions at a time: each renders in its own process.
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await one(job);
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
