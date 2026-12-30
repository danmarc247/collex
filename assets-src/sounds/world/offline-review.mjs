// Exports dry fallback cues, isolated ambience layers and five crowded mixes from the game graph.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const output = process.argv[2];
const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('**/world-sound-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto(`${server.resolvedUrls.local[0]}world-sound-test`);
  await page.exposeFunction('savePcm', (name, data) =>
    writeFileSync(`${output}/${name}.f32`, Buffer.from(data, 'base64')),
  );
  const results = await page.evaluate(async () => {
    const { ZZFX } = await import('/node_modules/zzfx/ZzFX.js');
    const { SOUNDS } = await import('/src/engine/audio/sounds.ts');
    const { WORLD_SAMPLES } = await import('/src/engine/audio/samples/world.data.ts');
    const { COMBAT_SAMPLES } = await import('/src/engine/audio/samples/combat.data.ts');
    const { SAMPLES } = await import('/src/engine/audio/samples/manifest.ts');
    const { renderPlaceSound } = await import('/src/engine/audio/sectorAcoustics.ts');
    const { AmbienceVoices } = await import('/src/engine/audio/ambienceVoices.ts');
    const { AudioEngineCore } = await import('/src/engine/audio/engine.ts');
    const { AUDIO_TUNING, LAYERS } = await import('/src/engine/audio/layers.ts');
    const { createSampleBank } = await import('/src/engine/audio/samples/bank.ts');
    const { mulberry32 } = await import('/src/engine/audio/spatial.ts');

    Math.random = mulberry32(2317);
    const build = (...params) => ZZFX.buildSamples(...params);
    const rate = 48000;
    const save = async (name, samples) => {
      const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
      let text = '';
      for (let i = 0; i < bytes.length; i += 16384) {
        text += String.fromCharCode(...bytes.subarray(i, i + 16384));
      }
      await window.savePcm(name, btoa(text));
    };
    for (const name of Object.keys(WORLD_SAMPLES)) {
      const pcm = renderPlaceSound(SOUNDS[name], ZZFX.sampleRate, name, build, undefined);
      const ctx = new OfflineAudioContext(1, Math.ceil(pcm.length * rate / ZZFX.sampleRate), rate);
      const buffer = ctx.createBuffer(1, pcm.length, ZZFX.sampleRate);
      buffer.copyToChannel(pcm, 0);
      const source = new AudioBufferSourceNode(ctx, { buffer });
      source.connect(ctx.destination);
      source.start();
      await save(name, (await ctx.startRendering()).getChannelData(0));
    }

    for (const name of ['rain_sheet_metal', 'rain_asphalt', 'rain_on_glass', 'drips', 'wind_gantry', 'maglev_pass']) {
      const ctx = new OfflineAudioContext(1, 6 * rate, rate);
      const engine = new AudioEngineCore({ ctx, limiter: {
        connectFrom() {}, connectTo() {}, dispose() {},
      } });
      const bus = new GainNode(ctx);
      bus.connect(ctx.destination);
      const dry = new AmbienceVoices({
        context: ctx, rnd: mulberry32(177), noise: engine.graph.noise,
        char: { plink: 1 }, ambBus: bus, ambRevIn: new GainNode(ctx), ambDelIn: new GainNode(ctx),
      });
      const def = LAYERS.find((item) => item.id === name);
      const voice = dry.startLayer(def, 0);
      voice.out.gain.value = def.recipe.level;
      if (def.recipe.kind === 'grains') {
        voice.nextAt = 0.1;
        for (let i = 0; i < 36; i++) dry.scheduleGrains(voice, def.recipe, i / 6);
      }
      await save(`amb-${name}`, (await ctx.startRendering()).getChannelData(0));
      dry.stopLayer(voice);
      engine.dispose();
    }

    const places = ['corroded_noir', 'ferrofluid_forge', 'bloom_gallery', 'schematic_vellum', 'splintered_web'];
    const combat = Object.keys(COMBAT_SAMPLES);
    const measurements = [];
    for (const [index, place] of places.entries()) {
      const sector = index + 1;
      const local = Object.entries(WORLD_SAMPLES).filter(([, def]) => def.scope === `sector-${sector}`);
      const movements = local.filter(([name]) => /^move_|_move$/.test(name)).map(([name]) => name);
      const warnings = local.filter(([name]) => /^telegraph_|_telegraph$/.test(name)).map(([name]) => name);
      const warning = warnings[0];
      const render = async (includeWarning) => {
        const ctx = new OfflineAudioContext(1, 7 * rate, rate);
        const limiter = new DynamicsCompressorNode(ctx, {
          threshold: AUDIO_TUNING.limiterDb, ratio: 20, attack: 0.002, release: 0.15, knee: 0,
        });
        const bank = createSampleBank({
          context: ctx, table: SAMPLES, read: async (path) => {
            const response = await fetch('/' + path);
            if (!response.ok) throw Error(path);
            return response.arrayBuffer();
          },
        });
        const engine = new AudioEngineCore({
          ctx, limiter: { connectFrom: (node) => node.connect(limiter),
            connectTo: (node) => limiter.connect(node), dispose: () => limiter.disconnect() },
          build, buildRate: ZZFX.sampleRate, samples: bank,
        });
        engine.setScene('reference', 0, [], place);
        bank.enter(sector, place);
        await engine.unlock();
        while (bank.stats().loading) await new Promise((resolve) => setTimeout(resolve, 10));
        const required = Object.values(SAMPLES).filter((d) =>
          !d.reviewOnly && (d.scope === 'core' || d.scope === `sector-${sector}`)).reduce((n, d) => n + d.variants, 0);
        if (bank.stats().decoded !== required) throw Error(`Sector ${sector} missing recordings`);
        let maxReduction = 0;
        let maxBusy = 0;
        const previousGain = SOUNDS[warning].gain;
        if (!includeWarning) SOUNDS[warning].gain = 0;
        try {
          const steps = [];
          for (let tick = 1; tick <= 210; tick++) {
            steps.push(ctx.suspend(3 + tick / 60).then(() => {
              maxReduction = Math.max(maxReduction, -limiter.reduction);
              const listener = { tick, azimuth: 0.1, x: 0, z: 0 };
              if (tick % 4 === 0 && tick <= 120) {
                const enemy = tick / 4 - 1;
                const radius = 3 + enemy % 7;
                const x = Math.cos(enemy * 2.4) * radius;
                const z = Math.sin(enemy * 2.4) * radius;
                engine.play(movements[enemy % movements.length], listener, x, z);
                engine.play(combat[enemy % combat.length], listener, x, z);
                engine.play(['hit_armour_light', 'hit_shield_heavy', 'hit_flesh_crit'][enemy % 3], listener, x, z);
              }
              if (tick === 60) engine.play(warning, listener, 1, 1);
              maxBusy = Math.max(maxBusy, engine.stats().oneShotsBusy);
              return ctx.resume();
            }));
          }
          const result = await ctx.startRendering();
          await Promise.all(steps);
          await save(`sector-${sector}-${includeWarning ? 'fight' : 'bed'}`, result.getChannelData(0).subarray(3 * rate));
          return { maxReduction, maxBusy, errors: engine.errors };
        } finally {
          SOUNDS[warning].gain = previousGain;
          engine.dispose();
        }
      };
      measurements.push({ sector, warning, ...await render(true) });
      await render(false);
    }
    return measurements;
  });
  writeFileSync(`${output}/mix.json`, JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
