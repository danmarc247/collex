import { getContext } from 'tone';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AudioMix, ListenerState } from '../../src/engine/audio/api';
import type { AudioEngineCore, LimiterPort } from '../../src/engine/audio/engine';
import { createAudioEngine } from '../../src/engine/audio/index';
import { AUDIO_TUNING } from '../../src/engine/audio/layers';
import { createOwnerLoop } from '../../src/engine/audio/ownerLoop';
import { PLACE_LAYERS } from '../../src/engine/audio/placeAmbience';
import { HUB_PLACES, PLACE_BEDS } from '../../src/engine/audio/placeBeds';
import { SECTOR2_ALL_BOSS_IDS, SECTOR2_BASE_ENEMY_KINDS } from '../../src/engine/audio/sector2SoundSets';
import { type AudioRoutingEvent, SOUNDS } from '../../src/engine/audio/sounds';
import { levels } from '../../src/engine/audio/synth';
import { createFlow } from '../../src/game/flow';
import { watchPage } from '../../src/game/game/pageEvents';
import type { LevelLight, Zone } from '../../src/sim/level/schema';
import { ZONES } from '../../src/sim/level/schema';
import type { SimEvent } from '../../src/sim/world/events';
import { wavLoop } from './wavLoop';

const listener = (tick = 0, x = 0, z = 0): ListenerState => ({ x, z, azimuth: 0.4, tick });
const mixOf = (zone: Zone, extra: Partial<AudioMix> = {}): AudioMix => ({
  zones: { [zone]: 1 },
  combat: 0,
  compliance: 0,
  friction: 0,
  menu: false,
  ...extra,
});

const lights: LevelLight[] = [
  { kind: 'tube', x: 2, y: 3, z: 1, color: 0xffffff, intensity: 1, radius: 6, flicker: 'dying', rot: 0 },
  { kind: 'sign', x: -3, y: 3, z: 2, color: 0xff00ff, intensity: 1, radius: 6, flicker: 'buzz', rot: 1 },
  { kind: 'crt', x: 0, y: 1, z: -2, color: 0x88ffff, intensity: 1, radius: 3, flicker: 'strobe', rot: 0 },
  {
    kind: 'sodium',
    x: 30,
    y: 6,
    z: 30,
    color: 0xffaa33,
    intensity: 2,
    radius: 12,
    flicker: 'steady',
    rot: 0,
  },
  {
    kind: 'barrel_fire',
    x: 4,
    y: 1,
    z: -4,
    color: 0xff6622,
    intensity: 1,
    radius: 5,
    flicker: 'pulse',
    rot: 0,
  },
];

function mixedEvents(i: number): SimEvent[] {
  const p = { x: (i % 13) - 6, z: (i % 7) - 3 };
  return [
    {
      type: 'swing',
      entity: 1,
      weapon: i % 2 ? 'rebar_halberd' : 'stun_baton',
      angle: 0,
      arc: 1,
      range: 2,
      ...p,
    },
    { type: 'hit', target: 2, amount: 3, crit: i % 3 === 0, player: i % 5 === 0, killed: i % 4 === 0, ...p },
    { type: 'step', foot: 'l', surface: 1 + (i % 6), wet: i % 2 === 0, ...p },
    {
      type: 'death',
      entity: 2,
      kind: (['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'] as const)[i % 6] ?? 'drone',
      elite: false,
      ...p,
    },
    { type: 'drop', entity: 3, tier: ((i % 6) + 1) as 1, what: 'item', ...p },
    { type: 'vendor', station: 'vending', action: 'gamble', item: null },
    { type: 'shot', entity: 1, weapon: 'pump_shotgun', angle: 0, ...p },
    { type: 'stim' },
  ];
}

describe('audio engine in the browser', () => {
  // The game unlocks audio from the first click; give the page a real user gesture the same way.
  beforeAll(async () => {
    const button = document.createElement('button');
    button.textContent = 'Start take';
    document.body.appendChild(button);
    await userEvent.click(button);
    button.remove();
  });

  test('hiding the page pauses play and suspends the shared audio context until visible', async () => {
    const audio = (await createAudioEngine()) as AudioEngineCore;
    const flow = createFlow(true);
    const persist = vi.fn();
    const read = vi.fn(async () => new Response(wavLoop()));
    const loop = createOwnerLoop(audio.musicInput, new Set(['zone_corroded_noir.mp3']), read);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const off = watchPage({ audio, flow, persist, testMode: false, collapse: { phase: 'idle' } });
    const show = (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    try {
      await audio.unlock();
      expect(audio.context.state).toBe('running');
      const start = vi.spyOn(audio.context, 'createBufferSource');
      await loop.select('zone_corroded_noir', 1);
      expect(start).toHaveBeenCalledTimes(1);
      show('hidden');
      await expect.poll(() => audio.context.state).toBe('suspended');
      expect(flow.state).toBe('paused');
      expect(persist).toHaveBeenCalledTimes(1);
      const paused = audio.context.currentTime;
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(audio.context.currentTime).toBe(paused);
      show('visible');
      await expect.poll(() => audio.context.currentTime).toBeGreaterThan(paused);
      await loop.select('zone_corroded_noir', 1);
      expect(read).toHaveBeenCalledTimes(1);
      await expect.poll(() => audio.context.state).toBe('running');
      expect(flow.state).toBe('paused');
      expect(audio.errors).toBe(0);
    } finally {
      off();
      loop.dispose();
      visibility.mockRestore();
      audio.setPaused(false);
      audio.dispose();
    }
  });

  test('a visible menu ducks dry and wet ambience to 60 percent and restores it on close', async () => {
    const audio = (await createAudioEngine()) as AudioEngineCore;
    await audio.unlock();
    audio.setScene('hub', 0, lights);
    audio.setVolumes({ master: 1, effects: 1, ambience: 0.75 });
    const targets = vi.spyOn(AudioParam.prototype, 'setTargetAtTime');
    try {
      for (const menu of [true, false]) {
        targets.mockClear();
        audio.update(listener(menu ? 1 : 2), mixOf('street', { menu }), 1 / 60);
        const expected = AUDIO_TUNING.ambienceLevel * 0.75 * (menu ? 0.6 : 1);
        const matching = targets.mock.calls.filter(
          ([gain, , tau]) => Math.abs(gain - expected) < 1e-6 && tau === 0.3,
        );
        expect(matching).toHaveLength(3);
        expect(audio.context.state).toBe('running');
      }
    } finally {
      targets.mockRestore();
      audio.dispose();
    }
  });
  test('Shared context: zzfx, Tone.js and the engine report the same context', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    await engine.unlock();
    const { ZZFX } = await import('zzfx');
    expect(engine.unlocked).toBe(true);
    expect(ZZFX.audioContext).toBe(engine.context);
    expect(getContext().rawContext).toBe(engine.context);
    expect(engine.debug().context).toContain('running');
    engine.dispose();
  });

  test('Zone change moves the mix: street then breakroom gives a different audible set', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    await engine.unlock();
    engine.setScene('hub', 0, lights);
    for (let i = 0; i < 300; i++) engine.update(listener(i), mixOf('street'), 1 / 30);
    const street = engine.debug().audible;
    for (let i = 300; i < 900; i++) engine.update(listener(i), mixOf('breakroom'), 1 / 30);
    const breakroom = engine.debug().audible;
    expect(street.length).toBeGreaterThanOrEqual(8);
    expect(breakroom.length).toBeGreaterThanOrEqual(8);
    expect(breakroom).not.toEqual(street);
    expect(street).toContain('rain_asphalt');
    expect(breakroom).toContain('vending_compressor');
    expect(breakroom).not.toContain('rain_asphalt');
    expect(engine.debug().layers).toBeLessThanOrEqual(AUDIO_TUNING.maxLayers + 6);
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('Mute: master volume 0 sets the master gain value to 0', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    await engine.unlock();
    engine.setVolumes({ master: 0, effects: 1, ambience: 1 });
    expect(engine.masterGain()).toBe(0);
    engine.setVolumes({ master: 0.5, effects: 1, ambience: 1 });
    expect(engine.masterGain()).toBeCloseTo(0.5);
    engine.dispose();
  });

  test('before the first click the context stays suspended and updates play nothing', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    engine.setScene('hub', 0, lights);
    for (let i = 0; i < 60; i++) engine.update(listener(i), mixOf('street'), 1 / 30);
    expect(engine.unlocked).toBe(false);
    expect(engine.context.state).toBe('suspended');
    expect(engine.debug().audible).toEqual([]);
    engine.dispose();
  });

  test('200 handle() calls with mixed events and 20 setScene calls do not throw or leak', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    // Events before unlock are dropped, not queued.
    engine.handle(mixedEvents(0), listener());
    expect(engine.stats().oneShotsBusy).toBe(0);
    await engine.unlock();
    const zones = ZONES;
    for (let s = 0; s < 20; s++) {
      engine.setScene(s % 2 ? 'foundry' : 'stacks', s, lights);
      for (let i = 0; i < 10; i++) {
        const tick = s * 100 + i * 4;
        const z = zones[s % zones.length] ?? 'street';
        engine.update(listener(tick), mixOf(z, { combat: (i % 3) / 2, friction: 0.3 }), 1 / 60);
        engine.handle(mixedEvents(s * 10 + i), listener(tick));
      }
    }
    engine.ui('click');
    engine.setPaused(true);
    engine.setPaused(false);
    expect(engine.errors).toBe(0);
    const st = engine.stats();
    expect(st.layers).toBeLessThanOrEqual(AUDIO_TUNING.maxLayers + 6);
    expect(st.oneShotsBusy).toBeLessThanOrEqual(AUDIO_TUNING.oneShotVoices);
    const persistent = st.persistent;
    engine.setScene('hub', 0, lights);
    expect(engine.stats().persistent).toBe(persistent);
    engine.dispose();
    expect(() => engine.update(listener(), mixOf('street'), 0.016)).not.toThrow();
    expect(() => engine.handle(mixedEvents(1), listener())).not.toThrow();
  });

  test('Sector 2 enemy sound sets, 30-swarm maxPerFrame cap, 48-tick Cobalt Leviathan phase gate, and gain ceiling <= 1.0', async () => {
    const engine = (await createAudioEngine()) as AudioEngineCore;
    await engine.unlock();
    engine.setScene('foundry', 0, lights);

    // Master gain clamps cleanly <= 1.0 even on out-of-range volume inputs
    engine.setVolumes({ master: 2.5, effects: 1.5, ambience: 1.0 });
    expect(engine.masterGain()).toBeLessThanOrEqual(1.0);
    engine.setVolumes({ master: 0.9, effects: 1.0, ambience: 1.0 });
    expect(engine.masterGain()).toBeLessThanOrEqual(1.0);

    // 30-swarm simultaneous attacks on one tick respect maxPerFrame without throwing or overflowing voices
    const swarmEvents: AudioRoutingEvent[] = [];
    for (let i = 0; i < 30; i++) {
      const arch = SECTOR2_BASE_ENEMY_KINDS[i % SECTOR2_BASE_ENEMY_KINDS.length] ?? 'foundry_smelter';
      swarmEvents.push({ type: 'attack', kind: 'heretic', archetype: arch, x: 2, z: 2 });
    }
    engine.handle(swarmEvents as unknown as SimEvent[], listener(10, 0, 0));
    expect(engine.stats().oneShotsBusy).toBeLessThanOrEqual(12);

    // Direct play() calls on the same tick also obey maxPerFrame (e.g. attack_foundry_smelter maxPerFrame === 2)
    expect(engine.play('attack_foundry_smelter', listener(20, 0, 0), 1, 1)).toBe(true);
    expect(engine.play('attack_foundry_smelter', listener(20, 0, 0), 1, 1)).toBe(true);
    expect(engine.play('attack_foundry_smelter', listener(20, 0, 0), 1, 1)).toBe(false);
    // Next tick resets per-tick play budget
    expect(engine.play('attack_foundry_smelter', listener(21, 0, 0), 1, 1)).toBe(true);

    // Cobalt Leviathan phase shift cue enforces 48-tick minGapTicks
    expect(engine.play('phase_cobalt_leviathan', listener(100, 0, 0), 0, 0)).toBe(true);
    expect(engine.play('phase_cobalt_leviathan', listener(120, 0, 0), 0, 0)).toBe(false);
    expect(engine.play('phase_cobalt_leviathan', listener(148, 0, 0), 0, 0)).toBe(true);

    // Every Sector 2 boss id & enemy_ability resolves cleanly via handle()
    const abilityAndBossEvents: AudioRoutingEvent[] = [
      { type: 'enemy_ability', archetype: 'foundry_smelter', action: 'crucible', x: 1, z: 1 },
      { type: 'enemy_ability', archetype: 'ferrofluid_hound', action: 'lunge', x: 1, z: 1 },
      { type: 'enemy_ability', archetype: 'sodium_arc_drone', action: 'chain_arc', x: 1, z: 1 },
      { type: 'enemy_ability', archetype: 'slag_brute', action: 'armor_slam', x: 1, z: 1 },
      ...SECTOR2_ALL_BOSS_IDS.map(
        (id) =>
          ({ type: 'boss', action: 'attack', kind: id, archetype: id, x: 2, z: 2 }) as AudioRoutingEvent,
      ),
    ];
    engine.handle(abilityAndBossEvents as unknown as SimEvent[], listener(200, 0, 0));
    expect(engine.errors).toBe(0);
    engine.dispose();
  });
});

/** Builds the engine core on an OfflineAudioContext with a native limiter of the same settings. */
async function offlineEngine(seconds: number) {
  const { AudioEngineCore } = await import('../../src/engine/audio/engine');
  const { ZZFX } = await import('zzfx');
  const ctx = new OfflineAudioContext(2, Math.floor(48000 * seconds), 48000);
  const comp = new DynamicsCompressorNode(ctx, {
    threshold: AUDIO_TUNING.limiterDb,
    ratio: 20,
    attack: 0.002,
    release: 0.15,
    knee: 0,
  });
  const limiter: LimiterPort = {
    connectFrom: (src) => src.connect(comp),
    connectTo: (dst) => comp.connect(dst),
    dispose: () => comp.disconnect(),
  };
  const engine = new AudioEngineCore({
    ctx,
    limiter,
    build: (...p) => ZZFX.buildSamples(...p),
    buildRate: ZZFX.sampleRate,
  });
  await engine.unlock();
  return { ctx, engine };
}

const toDb = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
const db = (v: number) => toDb(v).toFixed(1);
/** Seconds before measuring: the native compressor starts with heavy gain reduction. */
const WARM = 0.5;

test('left and right steps play at different speeds', async () => {
  const { engine } = await offlineEngine(1);
  const rates: number[] = [];
  const Source = AudioBufferSourceNode;
  vi.stubGlobal(
    'AudioBufferSourceNode',
    class extends Source {
      constructor(ctx: BaseAudioContext, options?: AudioBufferSourceOptions) {
        super(ctx, options);
        rates.push(options?.playbackRate ?? 1);
      }
    },
  );
  try {
    for (let i = 0; i < 8; i++) {
      const foot = i % 2 ? 'r' : 'l';
      engine.handle([{ type: 'step', foot, surface: 1, wet: false, x: 0, z: 0 }], listener(i * 10));
    }
    expect(rates).toHaveLength(8);
    const left = rates.filter((_, i) => i % 2 === 0);
    const right = rates.filter((_, i) => i % 2 === 1);
    expect(Math.max(...left)).toBeLessThan(Math.min(...right));
    expect(engine.errors).toBe(0);
  } finally {
    vi.unstubAllGlobals();
    engine.dispose();
  }
});

describe('campaign ambience playback', () => {
  test.each([...Object.keys(PLACE_BEDS), 'corroded_noir'])('%s plays its own mix', async (place) => {
    const { ctx, engine } = await offlineEngine(2);
    try {
      const hub = Object.entries(HUB_PLACES).find(([, id]) => id === place);
      engine.setScene(hub ? 'hub' : 'stacks', hub ? Number(hub[0]) : 1, [], place);
      engine.settle(listener(), mixOf('street'));
      const audible = engine.debug().audible;
      const active = PLACE_LAYERS.filter((layer) => audible.includes(layer.id));
      expect(active.map((layer) => layer.id)).toEqual(
        PLACE_LAYERS.filter((layer) => layer.places?.[place]).map((layer) => layer.id),
      );
      const out = await ctx.startRendering();
      const { peak, rms } = levels(out.getChannelData(0).subarray(ctx.sampleRate));
      expect(rms).toBeGreaterThan(0);
      expect(peak).toBeLessThan(1);
      expect(engine.errors).toBe(0);
    } finally {
      engine.dispose();
    }
  });
});

describe('audio levels measured offline', () => {
  test('summed ambience per zone stays well below full scale; effects never clip', async () => {
    const seconds = 6;
    const report: string[] = [];
    const ambienceRms: number[] = [];
    for (const zone of ZONES) {
      const { ctx, engine } = await offlineEngine(seconds);
      engine.setScene('reference', 6, lights);
      const m = mixOf(zone);
      engine.settle(listener(0), m);
      for (let t = 0.1; t < seconds; t += 0.1) {
        const tick = Math.round(t * 60);
        void ctx.suspend(t).then(() => {
          engine.update(listener(tick), m, 0.1);
          void ctx.resume();
        });
      }
      const out = await ctx.startRendering();
      const l = levels(out.getChannelData(0).subarray(48000));
      ambienceRms.push(l.rms);
      report.push(
        `ambience ${zone}: peak ${db(l.peak)} dBFS, rms ${db(l.rms)} dBFS, layers ${engine.debug().audible.length}`,
      );
      expect(l.peak).toBeLessThan(0.9);
      expect(l.rms).toBeGreaterThan(0.001);
    }

    // Loudest effects one at a time at the listener, after the limiter has warmed up.
    const loud = [
      'explosion',
      'shot_shotgun',
      'shot_rifle',
      'playerDeath',
      'hit',
      'hit_crit',
      'death_enforcer',
      'drop_t6',
      'level',
    ];
    const fxRms: number[] = [];
    for (const name of loud) {
      const len =
        SOUNDS[name]?.layers.reduce(
          (m, l) => Math.max(m, (l.at ?? 0) + ('noise' in l ? l.noise.dur : 0.3)),
          0.1,
        ) ?? 0.3;
      const { ctx, engine } = await offlineEngine(WARM + len + 0.5);
      void ctx.suspend(WARM).then(() => {
        engine.play(name, null);
        void ctx.resume();
      });
      const out = await ctx.startRendering();
      const at = Math.floor(48000 * WARM);
      const l = levels(out.getChannelData(0).subarray(at, at + Math.floor(48000 * Math.min(len, 0.5))));
      fxRms.push(l.rms);
      report.push(`effect ${name}: peak ${db(l.peak)} dBFS, rms ${db(l.rms)} dBFS`);
      expect(l.peak).toBeLessThanOrEqual(1);
    }

    // Forty effects at once through the limiter.
    {
      const { ctx, engine } = await offlineEngine(WARM + 3);
      const names = Object.keys(SOUNDS).filter((n) => !n.startsWith('ui_'));
      void ctx.suspend(WARM).then(() => {
        const frames = engine as unknown as { frameCount: Map<string, number> };
        for (let i = 0; i < 40; i++) {
          // Bypass per-frame caps: treat each play as its own frame.
          frames.frameCount.clear();
          engine.play(
            i < 20 ? (names[(i * 7) % names.length] ?? 'hit') : (loud[i % loud.length] ?? 'hit'),
            null,
          );
        }
        void ctx.resume();
      });
      const out = await ctx.startRendering();
      const l = levels(out.getChannelData(0));
      const r = levels(out.getChannelData(1));
      report.push(`40 effects at once: peak L ${db(l.peak)} R ${db(r.peak)} dBFS`);
      expect(Math.max(l.peak, r.peak)).toBeLessThanOrEqual(1);
    }
    const ambMax = Math.max(...ambienceRms);
    const hitRms = fxRms[loud.indexOf('hit')] ?? 0;
    report.push(`loudest ambience rms ${db(ambMax)} dBFS vs reference hit rms ${db(hitRms)} dBFS`);
    console.log(`\n${report.join('\n')}`);
    // Ambience sits clearly below effects: at least 8 dB under the reference hit.
    expect(toDb(ambMax)).toBeLessThan(toDb(hitRms) - 8);
  }, 120_000);
});

test('travel replaces warmed movement buffers once per place and preserves warnings', async () => {
  const { ctx, engine } = await offlineEngine(1);
  const create = vi.spyOn(ctx, 'createBuffer');
  try {
    engine.play('telegraph', null);
    engine.play('step_grate', null);
    const signatures = new Set<string>();
    const places = [
      'projection_sanctuary',
      'corroded_noir',
      'subdeck_media',
      'cyanotype_vault',
      ...Object.keys(PLACE_BEDS),
    ];
    for (const place of places) {
      const hub = ['projection_sanctuary', ...Object.values(HUB_PLACES)].indexOf(place);
      const enter = () =>
        engine.setScene(hub < 0 ? 'stacks' : 'hub', Math.max(0, hub), [], hub < 0 ? place : undefined);
      create.mockClear();
      enter();
      expect(engine.play('step_grate', null)).toBe(true);
      expect(engine.play('telegraph', null)).toBe(true);
      enter();
      engine.play('step_grate', null);
      expect(create, place).toHaveBeenCalledTimes(1);
      const buffer = create.mock.results[0]?.value;
      if (!(buffer instanceof AudioBuffer)) throw new Error(place);
      const data = buffer.getChannelData(0);
      signatures.add(data.filter((_, i) => i % 97 === 0).join(','));
    }
    expect(signatures.size).toBe(21);
    expect(engine.errors).toBe(0);
  } finally {
    create.mockRestore();
    engine.dispose();
  }
});

test('dialogue follows the effects slider and respects pause', async () => {
  for (const mode of ['audible', 'muted', 'paused']) {
    const { ctx, engine } = await offlineEngine(0.25);
    try {
      engine.setVolumes({ master: 1, effects: mode === 'muted' ? 0 : 1, ambience: 0 });
      engine.setPaused(mode === 'paused');
      engine.dialogueVoice('K-04', 'H');
      const output = await ctx.startRendering();
      const { peak } = levels(output.getChannelData(0));
      if (mode === 'audible') expect(peak).toBeGreaterThan(0.001);
      else expect(peak).toBe(0);
    } finally {
      engine.dispose();
    }
  }
});

test('moving past an audible light reuses only the departing voice and resets on travel', async () => {
  const { AudioGraph } = await import('../../src/engine/audio/audioGraph');
  const { LightVoices } = await import('../../src/engine/audio/lightVoices');
  const { blendCharacter, zoneWeights } = await import('../../src/engine/audio/layers');
  const ctx = new OfflineAudioContext(2, 4800, 48000);
  const limiter = new DynamicsCompressorNode(ctx);
  const graph = new AudioGraph(
    ctx,
    {
      connectFrom: (src) => src.connect(limiter),
      connectTo: (dst) => limiter.connect(dst),
      dispose: () => limiter.disconnect(),
    },
    blendCharacter(zoneWeights(mixOf('street'))),
  );
  try {
    const pool = new LightVoices(ctx, graph.lightVoices, () => false);
    const count = AUDIO_TUNING.lightVoices;
    const lamps = Array.from({ length: count + 1 }, (_, x) => ({ ...(lights[0] as LevelLight), x, z: 0 }));
    pool.setScene(lamps);
    pool.update(listener(1, 0, 0), 0, 0);
    const ids = () => graph.lightVoices.map((v) => v.light);
    expect(ids()).toEqual(lamps.slice(0, count).map((l) => l.x));
    pool.update(listener(17, count, 0), AUDIO_TUNING.lightReassign, 0);
    expect(ids()).toEqual([count, ...lamps.slice(1, count).map((l) => l.x)]);
    pool.setScene([]);
    expect(ids()).toEqual(Array(count).fill(-1));
  } finally {
    graph.dispose();
    limiter.disconnect();
  }
});
