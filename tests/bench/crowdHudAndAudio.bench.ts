import { Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { AudioEngineCore } from '../../src/engine/audio/engine';
import { createCameraRig } from '../../src/game/camera';
import {
  createCharacterInSlot,
  createEmptyRoster,
  isSlotFreshlyCreated,
  loadRoster,
  type RosterStorageLike,
  saveRoster,
} from '../../src/game/contracts/rosterStorage';
import { createAudioMix } from '../../src/game/game/audioMix';
import { createHudSync } from '../../src/game/hudSync';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { withObservationFrame } from '../../src/sim/observations';
import { applyAilmentBuildup } from '../../src/sim/systems/ailments';
import { setEnemyLiveState, spawnEnemy } from '../../src/sim/systems/combat';
import { inventory } from '../../src/sim/systems/internal';
import { spawnDrops } from '../../src/sim/systems/loot';
import { getSkillLoadout } from '../../src/sim/systems/skills';
import type { SimEvent } from '../../src/sim/world/events';
import { Player } from '../../src/sim/world/traits';

class BenchAudioParam {
  value: number;
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number): this {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
}

class BenchAudioNode {
  connect(dest: BenchAudioNode): BenchAudioNode {
    return dest;
  }
  disconnect(): void {}
}

class BenchGainNode extends BenchAudioNode {
  gain: BenchAudioParam;
  constructor(_ctx: unknown, opts?: { gain?: number }) {
    super();
    this.gain = new BenchAudioParam(opts?.gain ?? 1);
  }
}

class BenchWaveShaperNode extends BenchAudioNode {}
class BenchChannelMergerNode extends BenchAudioNode {}
class BenchConvolverNode extends BenchAudioNode {
  buffer: unknown = null;
}

class BenchBiquadFilterNode extends BenchAudioNode {
  type: BiquadFilterType;
  frequency: BenchAudioParam;
  Q: BenchAudioParam;
  gain: BenchAudioParam;
  constructor(
    _ctx: unknown,
    opts?: { type?: BiquadFilterType; frequency?: number; Q?: number; gain?: number },
  ) {
    super();
    this.type = opts?.type ?? 'lowpass';
    this.frequency = new BenchAudioParam(opts?.frequency ?? 350);
    this.Q = new BenchAudioParam(opts?.Q ?? 1);
    this.gain = new BenchAudioParam(opts?.gain ?? 0);
  }
}

class BenchDelayNode extends BenchAudioNode {
  delayTime: BenchAudioParam;
  constructor(_ctx: unknown, opts?: { delayTime?: number }) {
    super();
    this.delayTime = new BenchAudioParam(opts?.delayTime ?? 0);
  }
}

class BenchOscillatorNode extends BenchAudioNode {
  type: OscillatorType;
  frequency: BenchAudioParam;
  detune: BenchAudioParam;
  constructor(_ctx: unknown, opts?: { type?: OscillatorType; frequency?: number; detune?: number }) {
    super();
    this.type = opts?.type ?? 'sine';
    this.frequency = new BenchAudioParam(opts?.frequency ?? 440);
    this.detune = new BenchAudioParam(opts?.detune ?? 0);
  }
  start(): void {}
  stop(): void {}
}

class BenchStereoPannerNode extends BenchAudioNode {
  pan: BenchAudioParam;
  constructor(_ctx: unknown, opts?: { pan?: number }) {
    super();
    this.pan = new BenchAudioParam(opts?.pan ?? 0);
  }
}

class BenchAudioBufferSourceNode extends BenchAudioNode {
  buffer: { duration: number } | null;
  playbackRate: BenchAudioParam;
  onended: (() => void) | null = null;
  constructor(_ctx: unknown, opts?: { buffer?: { duration: number } | null; playbackRate?: number }) {
    super();
    this.buffer = opts?.buffer ?? null;
    this.playbackRate = new BenchAudioParam(opts?.playbackRate ?? 1);
  }
  start(): void {}
  stop(): void {}
}

const AUDIO_GLOBALS: Record<string, unknown> = {
  GainNode: BenchGainNode,
  WaveShaperNode: BenchWaveShaperNode,
  BiquadFilterNode: BenchBiquadFilterNode,
  DelayNode: BenchDelayNode,
  ConvolverNode: BenchConvolverNode,
  ChannelMergerNode: BenchChannelMergerNode,
  OscillatorNode: BenchOscillatorNode,
  StereoPannerNode: BenchStereoPannerNode,
  AudioBufferSourceNode: BenchAudioBufferSourceNode,
};

function installAudioGlobals(): () => void {
  const saved = new Map<string, unknown>();
  for (const [k, v] of Object.entries(AUDIO_GLOBALS)) {
    saved.set(k, (globalThis as Record<string, unknown>)[k]);
    (globalThis as Record<string, unknown>)[k] = v;
  }
  return () => {
    for (const [k, v] of saved) {
      if (v === undefined) delete (globalThis as Record<string, unknown>)[k];
      else (globalThis as Record<string, unknown>)[k] = v;
    }
  };
}

function createFakeAudioContext(): { ctx: BaseAudioContext; advance(dt: number): void } {
  const destination = new BenchAudioNode();
  const raw = {
    sampleRate: 44100,
    currentTime: 0,
    state: 'running',
    destination,
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (ch: number) => data[ch] as Float32Array,
      };
    },
  };
  return {
    ctx: raw as unknown as BaseAudioContext,
    advance(dt: number) {
      raw.currentTime += dt;
    },
  };
}

function createMemoryStorage(): RosterStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

test('crowd HUD sync (80 enemies, 30 drops, ailments, cooling skills, regen) + audio bursts + roster read', async ({
  bench,
}) => {
  const restoreAudio = installAudioGlobals();
  const sim = createSim({ seed: 7, scene: 'tenement', skipPrologue: true }) as SimInternal;
  const rig = createCameraRig(16 / 9, { testMode: true });
  const { ctx, advance } = createFakeAudioContext();
  const audio = new AudioEngineCore({
    ctx,
    limiter: { connectFrom: () => {}, connectTo: () => {}, dispose: () => {} },
    seed: 7,
  });

  try {
    await audio.unlock();
    const focus = sim.level.start;
    rig.snap(focus.x, focus.z);
    const vp = { w: 1280, h: 720 };
    const sync = createHudSync(new Vector3());
    const mixFor = createAudioMix({ sim, rumble: () => 0.4, inMenu: () => false });

    // 80 awake enemies with live state & affixes
    const kinds = ['runner', 'enforcer', 'drone', 'heretic', 'standin'] as const;
    for (let i = 0; i < 80; i++) {
      const angle = (i * Math.PI * 2) / 80;
      const radius = 2.5 + (i % 6) * 1.6;
      const elite = i % 8 === 0;
      const e = spawnEnemy(
        sim,
        kinds[i % kinds.length] ?? 'runner',
        focus.x + Math.cos(angle) * radius,
        focus.z + Math.sin(angle) * radius,
        { pack: 100 + (i % 5), elite, level: 4 + (i % 3), awake: true },
      );
      setEnemyLiveState(sim.world, e, {
        spawnLevel: 4 + (i % 3),
        frozenAtSpawn: true,
        role: elite ? 'elite' : 'core',
        category: elite ? 'rare' : 'common',
        affixes: elite ? ['arc_capacitor', 'volatile_core'] : [],
        strippedByAntiClump: false,
        affixHpMult: 1,
        affixDamageMult: 1,
        affixSpeedMult: 1,
        affixArmorBonus: 0,
        baseHpMult: 1,
      });
    }

    // 30 drops (items + currencies)
    const inv = inventory(sim.world);
    for (let i = 0; i < 30; i++) {
      const angle = (i * Math.PI * 2) / 30;
      const x = focus.x + Math.cos(angle) * 4;
      const z = focus.z + Math.sin(angle) * 4;
      if (i < 15) {
        const item = generateItem(sim.rng.loot, inv, { tier: (1 + (i % 4)) as 1 | 2 | 3 | 4, level: 5 });
        spawnDrops(sim, x, z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      } else {
        spawnDrops(sim, x, z, [{ what: 'scrip', amount: 10, tier: 0, item: null }]);
      }
    }

    // Active ailments
    applyAilmentBuildup(sim, 'burn', 120);
    applyAilmentBuildup(sim, 'poison', 65);
    applyAilmentBuildup(sim, 'shock', 40);

    // Cooling skills + regenerating energy
    const loadout = getSkillLoadout(sim);
    loadout.slots[0].skillId = 'arc_discharge';
    loadout.slots[0].cooldownSteps = 90;
    loadout.slots[1].skillId = 'cryo_vent';
    loadout.slots[1].cooldownSteps = 45;
    loadout.slots[2].skillId = 'rebar_sweep';
    loadout.slots[2].cooldownSteps = 30;

    const playerEntity = sim.world.queryFirst(Player);
    let tick = 100;

    // 24 combat burst events per frame
    const burstEvents: SimEvent[] = [];
    for (let i = 0; i < 8; i++) {
      burstEvents.push({
        type: 'hit',
        target: i + 1,
        amount: 25,
        crit: i % 3 === 0,
        player: false,
        killed: i < 4,
        x: focus.x + 2,
        z: focus.z + 1,
      });
      burstEvents.push({
        type: 'splat',
        radius: 1,
        paint: 1,
        angle: 0,
        streak: i,
        x: focus.x + 2,
        z: focus.z + 1,
      });
    }
    for (let i = 0; i < 4; i++) {
      burstEvents.push({
        type: 'death',
        entity: i + 1,
        kind: 'runner',
        elite: false,
        x: focus.x + 2,
        z: focus.z + 1,
      });
      burstEvents.push({
        type: 'drop',
        entity: i + 50,
        what: 'scrip',
        tier: 0,
        x: focus.x + 2,
        z: focus.z + 1,
      });
    }

    // Roster with 6 populated slots
    const storage = createMemoryStorage();
    let roster = createEmptyRoster();
    for (let slot = 0; slot < 6; slot++) {
      roster = createCharacterInSlot(roster, slot, { callsign: `K-0${slot + 1}`, unitLevel: 5 + slot });
    }
    saveRoster(roster, storage);

    // Warm one frame so buffers/pools are initialized
    const listener = { x: focus.x, z: focus.z, azimuth: 0, tick: 1 };
    const mix0 = withObservationFrame(sim, () => {
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      return mixFor(focus);
    });
    audio.settle(listener, mix0);

    const crowdHudName = 'observeWorld + hudSync + audioMix (80 enemies, 30 drops, regen/cd)';
    const audioBurstName = 'audio handle(24 burst events) + update(1/60)';
    const rosterReadName = 'roster loadRoster + isSlotFreshlyCreated (6 slots)';

    const results = await bench.compare(
      bench(crowdHudName, () => {
        tick++;
        if (playerEntity) {
          const p = playerEntity.get(Player);
          if (p) playerEntity.set(Player, { ...p, energy: 20 + (tick % 80) });
        }
        loadout.slots[0].cooldownSteps = (tick % 90) + 1;
        loadout.slots[1].cooldownSteps = (tick % 45) + 1;
        withObservationFrame(sim, () => {
          sync.build(sim, [], rig, focus, vp, 1 / 60);
          mixFor(focus);
        });
      }),
      bench(audioBurstName, () => {
        tick++;
        advance(1 / 60);
        listener.tick = tick;
        audio.handle(burstEvents, listener);
        audio.update(listener, mix0, 1 / 60);
      }),
      bench(rosterReadName, () => {
        loadRoster(storage);
        isSlotFreshlyCreated(0, storage);
      }),
    );

    console.info('Crowd HUD & Audio mean duration (ms):', {
      crowdHud: results.get(crowdHudName)?.latency?.mean,
      audioBurst: results.get(audioBurstName)?.latency?.mean,
      rosterRead: results.get(rosterReadName)?.latency?.mean,
    });
    expect(results.get(crowdHudName)?.latency?.mean).toBeGreaterThan(0);
    expect(results.get(audioBurstName)?.latency?.mean).toBeGreaterThan(0);
    expect(results.get(rosterReadName)?.latency?.mean).toBeGreaterThan(0);
  } finally {
    audio.dispose();
    rig.dispose();
    destroySim(sim);
    restoreAudio();
  }
});
