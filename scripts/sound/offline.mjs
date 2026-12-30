// Playwright browser test and exporter. Use the same graph, effects pool and limiter settings as boot.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0 },
  cacheDir: 'node_modules/.cache/sound-vite',
  optimizeDeps: { noDiscovery: true },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/test-sounds', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`${server.resolvedUrls.local[0]}test-sounds`);
  await page.exposeFunction('save', (name, data) =>
    writeFileSync(`${process.argv[2]}/${name}.f32`, Buffer.from(data, 'base64')),
  );
  const stats = await page.evaluate(async () => {
    const { ZZFX } = await import('/node_modules/zzfx/ZzFX.js');
    const { SOUNDS } = await import('/src/engine/audio/sounds.ts');
    const { SAMPLES } = await import('/src/engine/audio/samples/manifest.ts');
    const { COMBAT_SAMPLES } = await import('/src/engine/audio/samples/combat.data.ts');
    const { renderPlaceSound } = await import('/src/engine/audio/sectorAcoustics.ts');
    const { AudioEngineCore } = await import('/src/engine/audio/engine.ts');
    const { AUDIO_TUNING } = await import('/src/engine/audio/layers.ts');
    const { createSampleBank } = await import('/src/engine/audio/samples/bank.ts');
    const build = (...p) => ZZFX.buildSamples(...p);
    const saveAudio = async (name, buffer) => {
      const bytes = new Uint8Array(buffer.getChannelData(0).buffer);
      let str = '';
      for (let i = 0; i < bytes.length; i += 16384)
        str += String.fromCharCode(...bytes.subarray(i, i + 16384));
      await window.save(name, btoa(str));
    };
    for (const name of Object.keys(SAMPLES)) {
      const pcm = renderPlaceSound(SOUNDS[name], ZZFX.sampleRate, name, build, undefined);
      const ctx = new OfflineAudioContext(1, Math.ceil((pcm.length * 48000) / ZZFX.sampleRate), 48000);
      const b = ctx.createBuffer(1, pcm.length, ZZFX.sampleRate);
      b.getChannelData(0).set(pcm);
      const source = new AudioBufferSourceNode(ctx, { buffer: b });
      source.connect(ctx.destination);
      source.start();
      await saveAudio(name, await ctx.startRendering());
    }
    // Scenario: Crowded fight. Repeat exactly the same event sequence with the warning bus muted.
    const fight = async (warn, recorded = false) => {
      const table = recorded
        ? { ...COMBAT_SAMPLES, telegraph_runner: { ...SAMPLES.telegraph_runner, reviewOnly: false } }
        : COMBAT_SAMPLES;
      const ctx = new OfflineAudioContext(1, 48000 * 6, 48000);
      const comp = new DynamicsCompressorNode(ctx, {
        threshold: AUDIO_TUNING.limiterDb,
        ratio: 20,
        attack: 0.002,
        release: 0.15,
        knee: 0,
      });
      const bank = createSampleBank({
        context: ctx,
        table,
        read: async (path) => (await fetch(`/${path}`)).arrayBuffer(),
      });
      const engine = new AudioEngineCore({
        ctx,
        build,
        buildRate: ZZFX.sampleRate,
        samples: bank,
        limiter: {
          connectFrom: (s) => s.connect(comp),
          connectTo: (d) => comp.connect(d),
          dispose: () => comp.disconnect(),
        },
      });
      engine.setScene('reference', 0, [], 'corroded_noir');
      await engine.unlock();
      while (bank.stats().loading) await new Promise((r) => setTimeout(r, 10));
      if (bank.stats().decoded !== Object.values(table).reduce((n, d) => n + d.variants, 0))
        throw Error('Missing take');
      const warning = SOUNDS.telegraph_runner;
      const gain = warning.gain;
      if (!warn) warning.gain = 0;
      let maxReduction = 0,
        maxBusy = 0;
      const cues = Object.keys(COMBAT_SAMPLES);
      // Chromium starts the compressor meter below zero even in silence. Give it three seconds to settle.
      const steps = [];
      for (let frame = 1; frame < 270; frame++) {
        steps.push(
          ctx.suspend(3 + frame / 100).then(() => {
            maxReduction = Math.max(maxReduction, -comp.reduction);
            const listener = { tick: frame, azimuth: 0.1, x: 0, z: 0 };
            if (frame % 6 === 0 && frame <= 180) {
              const i = frame / 6 - 1;
              const r = 3 + (i % 7);
              const x = Math.cos(i * 2.4) * r,
                z = Math.sin(i * 2.4) * r;
              engine.play(cues[i % cues.length], listener, x, z);
              engine.play(['hit_armour_light', 'hit_shield_heavy', 'hit_flesh_crit'][i % 3], listener, x, z);
            }
            if (frame === 90) engine.play('telegraph_runner', listener, 1, 1);
            maxBusy = Math.max(maxBusy, engine.stats().oneShotsBusy);
            return ctx.resume();
          }),
        );
      }
      const result = await ctx.startRendering();
      await Promise.all(steps);
      warning.gain = gain;
      if (engine.errors || maxBusy >= AUDIO_TUNING.oneShotVoices || maxReduction >= 3)
        throw Error(JSON.stringify({ errors: engine.errors, maxBusy, maxReduction }));
      await saveAudio((warn ? 'fight' : 'bed') + (recorded ? '-runner' : ''), result);
      engine.dispose();
      return { maxReduction, maxBusy };
    };
    const stats = await fight(true);
    await fight(false);
    if (SAMPLES.telegraph_runner) {
      stats.recorded = await fight(true, true);
      await fight(false, true);
    }
    return stats;
  });
  console.log(JSON.stringify(stats));
} finally {
  await browser.close();
  await server.close();
}
