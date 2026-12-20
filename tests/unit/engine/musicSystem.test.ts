import { describe, expect, test } from 'vitest';
import {
  EMPTY_MUSIC_MANIFEST,
  estimateLoopDecodedBytes,
  type MusicContext,
  type MusicInstallment,
  type MusicLayerRole,
  type MusicLoopDef,
  type MusicManifest,
  parseMusicManifest,
} from '../../../src/engine/audio/musicManifest';
import {
  CONVERSATION_DUCK_DB,
  computeTensionRangeGain,
  createDynamicMusicPlanner,
  dbToLinearGain,
  equalPowerFadeIn,
  equalPowerFadeOut,
  MUSIC_TIER_LIMITS,
} from '../../../src/engine/audio/musicMixer';

const BYTES_PER_MB = 1024 * 1024;

function makeLoop(overrides: Partial<MusicLoopDef> & { id: string }): MusicLoopDef {
  return {
    file: `music/${overrides.id}.ogg`,
    installment: 1,
    context: 'zone',
    bpm: 120,
    beatsPerBar: 4,
    bars: 4,
    layerRole: 'bed',
    tensionRange: [0, 1],
    weight: 1,
    lufsTrimDb: 0,
    fadeInBeats: 4,
    fadeOutBeats: 4,
    fadeCurve: 'equal_power',
    ...overrides,
  };
}

/**
 * Generates a realistic 60-loop manifest spanning all 5 Installments (12 loops per Installment):
 * - 10 zone loops per installment covering all 5 non-boss layer roles & overlapping tension ranges
 * - 2 boss/hub/extraction loops per installment
 */
function createSixtyLoopManifest(): MusicManifest {
  const loops: MusicLoopDef[] = [];
  const roles: readonly MusicLayerRole[] = ['bed', 'pulse', 'percussion', 'lead', 'tension'];

  for (const inst of [1, 2, 3, 4, 5] as const) {
    // 10 zone loops per installment (2 per role, all overlapping at tension = 0.5)
    for (let r = 0; r < roles.length; r++) {
      const role = roles[r] ?? 'bed';
      loops.push(
        makeLoop({
          id: `inst${inst}_zone_${role}_a`,
          installment: inst,
          context: 'zone',
          layerRole: role,
          tensionRange: [0, 1],
          estimatedDecodedBytes: 2 * BYTES_PER_MB,
        }),
        makeLoop({
          id: `inst${inst}_zone_${role}_b`,
          installment: inst,
          context: 'zone',
          layerRole: role,
          tensionRange: [0.2, 1],
          estimatedDecodedBytes: 2 * BYTES_PER_MB,
        }),
      );
    }

    // 2 extra loops per installment for boss & hub contexts (5 * 12 = 60 loops total)
    loops.push(
      makeLoop({
        id: `inst${inst}_boss_phase1`,
        installment: inst,
        context: 'boss',
        layerRole: 'boss_phase',
        bossPhase: 1,
        tensionRange: [0, 1],
        estimatedDecodedBytes: 2 * BYTES_PER_MB,
      }),
      makeLoop({
        id: `inst${inst}_hub_bed`,
        installment: inst,
        context: 'hub',
        layerRole: 'bed',
        tensionRange: [0, 1],
        estimatedDecodedBytes: 2 * BYTES_PER_MB,
      }),
    );
  }

  return parseMusicManifest({
    version: 1,
    defaultBpm: 120,
    loops,
  });
}

describe('musicManifest', () => {
  test('EMPTY_MUSIC_MANIFEST defines zero loops and safe defaults', () => {
    expect(EMPTY_MUSIC_MANIFEST).toEqual({
      version: 1,
      defaultBpm: 110,
      loops: [],
    });
  });

  test('parseMusicManifest returns EMPTY_MUSIC_MANIFEST on missing, malformed, or invalid input', () => {
    expect(parseMusicManifest(undefined)).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(parseMusicManifest(null)).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(parseMusicManifest('')).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(parseMusicManifest('{not valid json')).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(parseMusicManifest({ version: 1, defaultBpm: -5, loops: [] })).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(
      parseMusicManifest({
        version: 1,
        defaultBpm: 110,
        loops: [
          {
            ...makeLoop({ id: 'bad_range' }),
            tensionRange: [0.8, 0.2],
          },
        ],
      }),
    ).toEqual(EMPTY_MUSIC_MANIFEST);
    expect(
      parseMusicManifest({
        version: 1,
        defaultBpm: 110,
        loops: [
          {
            ...makeLoop({ id: 'bad_installment' }),
            installment: 99,
          },
        ],
      }),
    ).toEqual(EMPTY_MUSIC_MANIFEST);
  });

  test('parseMusicManifest accepts valid objects and JSON strings', () => {
    const rawObj = {
      version: 1,
      defaultBpm: 124,
      loops: [
        makeLoop({
          id: 'core_title_bed',
          installment: 'core',
          context: 'title',
          tilesets: ['tenement'],
          variationGroup: 'title_var',
          estimatedDecodedBytes: 1_500_000,
        }),
      ],
    };

    const parsedObj = parseMusicManifest(rawObj);
    expect(parsedObj.defaultBpm).toBe(124);
    expect(parsedObj.loops).toHaveLength(1);
    expect(parsedObj.loops[0]?.id).toBe('core_title_bed');

    const parsedJson = parseMusicManifest(JSON.stringify(rawObj));
    expect(parsedJson).toEqual(parsedObj);
  });

  test('estimateLoopDecodedBytes honors declared bytes or computes stereo float32 PCM size', () => {
    expect(
      estimateLoopDecodedBytes({
        bpm: 120,
        beatsPerBar: 4,
        bars: 4,
        estimatedDecodedBytes: 2_048_000,
      }),
    ).toBe(2_048_000);

    // 4 bars * 4 beats @ 120 BPM = 8.0 seconds * 48000 Hz * 2 ch * 4 bytes = 3,072,000 bytes
    expect(
      estimateLoopDecodedBytes({
        bpm: 120,
        beatsPerBar: 4,
        bars: 4,
      }),
    ).toBe(3_072_000);
  });
});

describe('Zero-Placeholder-Audio enforcement', () => {
  test('empty manifest returns clean silent no-op across all contexts and installments', () => {
    const planner = createDynamicMusicPlanner(EMPTY_MUSIC_MANIFEST, 'high');
    const contexts: readonly MusicContext[] = ['title', 'hub', 'zone', 'boss', 'extraction'];
    const installments: readonly MusicInstallment[] = ['core', 1, 2, 3, 4, 5];

    for (const installment of installments) {
      for (const context of contexts) {
        const result = planner.plan({
          installment,
          context,
          tilesetId: 'tenement',
          tension: 0.75,
          bossPhase: 2,
          ducked: false,
          barIndex: 0,
          seed: 7,
        });

        expect(result).toEqual({
          activeLoops: [],
          evictLoopIds: [],
          decodedRamBytes: 0,
          isNoop: true,
        });
      }
    }

    expect(planner.getResidentLoopIds()).toEqual([]);
    expect(planner.getDecodedRamBytes()).toBe(0);
  });
});

describe('Equal-power crossfades, tension curves, ducking, and LUFS trim', () => {
  test('equalPowerFadeIn and equalPowerFadeOut satisfy constant-power sin^2 + cos^2 = 1', () => {
    expect(equalPowerFadeIn(-0.5)).toBe(0);
    expect(equalPowerFadeIn(0)).toBe(0);
    expect(equalPowerFadeIn(1)).toBe(1);
    expect(equalPowerFadeIn(1.5)).toBe(1);

    expect(equalPowerFadeOut(-0.5)).toBe(1);
    expect(equalPowerFadeOut(0)).toBe(1);
    expect(equalPowerFadeOut(1)).toBe(0);
    expect(equalPowerFadeOut(1.5)).toBe(0);

    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const fin = equalPowerFadeIn(t);
      const fout = equalPowerFadeOut(t);
      expect(fin * fin + fout * fout).toBeCloseTo(1, 6);
    }
  });

  test('equal-power crossfade gains smoothly rise and fall across tension 0.0 -> 1.0', () => {
    const lowLoop = makeLoop({
      id: 'low_bed',
      layerRole: 'bed',
      tensionRange: [0.0, 0.6],
      fadeCurve: 'equal_power',
    });
    const highLoop = makeLoop({
      id: 'high_pulse',
      layerRole: 'pulse',
      tensionRange: [0.4, 1.0],
      fadeCurve: 'equal_power',
    });
    const manifest = parseMusicManifest({ version: 1, defaultBpm: 120, loops: [lowLoop, highLoop] });
    const planner = createDynamicMusicPlanner(manifest, 'mid');

    const lowGains: number[] = [];
    const highGains: number[] = [];

    for (let step = 0; step <= 10; step++) {
      const tension = step / 10;
      const res = planner.plan({
        installment: 1,
        context: 'zone',
        tension,
        ducked: false,
        barIndex: step,
        seed: 7,
      });

      const lowPlan = res.activeLoops.find((l) => l.id === 'low_bed');
      const highPlan = res.activeLoops.find((l) => l.id === 'high_pulse');
      lowGains.push(lowPlan?.gain ?? 0);
      highGains.push(highPlan?.gain ?? 0);
    }

    // Low bed starts at 1.0 for 0.0..0.4, smoothly drops across 0.4..0.6, and is 0 from 0.6..1.0
    expect(lowGains[0]).toBe(1);
    expect(lowGains[4]).toBe(1);
    expect(lowGains[5]).toBeCloseTo(Math.SQRT1_2, 5);
    expect(lowGains[6]).toBe(0);
    expect(lowGains[10]).toBe(0);

    // High pulse starts at 0 for 0.0..0.4, smoothly rises across 0.4..0.6, and holds 1.0 for 0.6..1.0
    expect(highGains[0]).toBe(0);
    expect(highGains[4]).toBe(0);
    expect(highGains[5]).toBeCloseTo(Math.SQRT1_2, 5);
    expect(highGains[6]).toBe(1);
    expect(highGains[10]).toBe(1);

    // Constant power across the [0.4, 0.6] crossfade zone
    for (const t of [0.42, 0.45, 0.5, 0.55, 0.58]) {
      const gLow = computeTensionRangeGain(t, [0.0, 0.6], 'equal_power');
      const gHigh = computeTensionRangeGain(t, [0.4, 1.0], 'equal_power');
      expect(gLow * gLow + gHigh * gHigh).toBeCloseTo(1, 6);
    }
  });

  test('-6 dB ducking halves amplitude (~0.501) and combines with lufsTrimDb', () => {
    expect(CONVERSATION_DUCK_DB).toBe(-6);
    expect(dbToLinearGain(-6)).toBeCloseTo(0.501187, 5);

    const manifest = parseMusicManifest({
      version: 1,
      defaultBpm: 120,
      loops: [
        makeLoop({ id: 'neutral', lufsTrimDb: 0 }),
        makeLoop({ id: 'trimmed', layerRole: 'pulse', lufsTrimDb: -3 }),
      ],
    });
    const planner = createDynamicMusicPlanner(manifest, 'mid');

    const unducked = planner.plan({
      installment: 1,
      context: 'zone',
      tension: 0.5,
      ducked: false,
      barIndex: 0,
      seed: 1,
    });
    const ducked = planner.plan({
      installment: 1,
      context: 'zone',
      tension: 0.5,
      ducked: true,
      barIndex: 1,
      seed: 1,
    });

    const uNeutral = unducked.activeLoops.find((l) => l.id === 'neutral');
    const dNeutral = ducked.activeLoops.find((l) => l.id === 'neutral');
    const uTrimmed = unducked.activeLoops.find((l) => l.id === 'trimmed');
    const dTrimmed = ducked.activeLoops.find((l) => l.id === 'trimmed');

    expect(uNeutral?.gain).toBeCloseTo(1, 6);
    expect(dNeutral?.duckGain).toBeCloseTo(0.501187, 5);
    expect(dNeutral?.gain).toBeCloseTo(0.501187, 5);

    const trimLinear = dbToLinearGain(-3);
    expect(uTrimmed?.gain).toBeCloseTo(trimLinear, 6);
    expect(dTrimmed?.gain).toBeCloseTo(trimLinear * 0.501187, 5);
  });
});

describe('60-loop multi-installment stress test, voice caps, variation rotation & LRU eviction', () => {
  test('selects only active Installment & context loops and enforces maxVoices (4 / 8 / 12)', () => {
    const manifest = createSixtyLoopManifest();
    expect(manifest.loops).toHaveLength(60);

    expect(MUSIC_TIER_LIMITS).toEqual({
      low: { maxRamMB: 32, maxVoices: 4 },
      mid: { maxRamMB: 48, maxVoices: 8 },
      high: { maxRamMB: 64, maxVoices: 12 },
    });

    const cases: readonly {
      tier: 'low' | 'mid' | 'high';
      expectedMaxVoices: number;
      inst: 1 | 2 | 3 | 4 | 5;
    }[] = [
      { tier: 'low', expectedMaxVoices: 4, inst: 1 },
      { tier: 'mid', expectedMaxVoices: 8, inst: 3 },
      { tier: 'high', expectedMaxVoices: 12, inst: 5 },
    ];

    for (const { tier, expectedMaxVoices, inst } of cases) {
      const planner = createDynamicMusicPlanner(manifest, tier);
      const res = planner.plan({
        installment: inst,
        context: 'zone',
        tension: 0.6,
        ducked: false,
        barIndex: 0,
        seed: 42,
      });

      expect(res.isNoop).toBe(false);
      // Each installment has 10 zone loops, so low=4, mid=8, high=min(12, 10)=10
      expect(res.activeLoops.length).toBeLessThanOrEqual(expectedMaxVoices);
      if (expectedMaxVoices <= 10) {
        expect(res.activeLoops).toHaveLength(expectedMaxVoices);
      }

      for (const loop of res.activeLoops) {
        expect(loop.installment).toBe(inst);
        expect(loop.context).toBe('zone');
      }

      // Low tier with maxVoices=4 should pick distinct layer roles rather than stacking duplicates
      if (tier === 'low') {
        const distinctRoles = new Set(res.activeLoops.map((l) => l.layerRole));
        expect(distinctRoles.size).toBe(4);
      }
    }

    // Verify high tier actually reaches 12 when 14 eligible loops are present
    const expandedManifest = parseMusicManifest({
      ...manifest,
      loops: [
        ...manifest.loops,
        makeLoop({ id: 'core_zone_bed_extra', installment: 'core', context: 'zone', layerRole: 'bed' }),
        makeLoop({ id: 'core_zone_pulse_extra', installment: 'core', context: 'zone', layerRole: 'pulse' }),
        makeLoop({ id: 'core_zone_lead_extra', installment: 'core', context: 'zone', layerRole: 'lead' }),
      ],
    });
    const highPlanner = createDynamicMusicPlanner(expandedManifest, 'high');
    const highRes = highPlanner.plan({
      installment: 2,
      context: 'zone',
      tension: 0.7,
      ducked: false,
      barIndex: 0,
      seed: 99,
    });
    expect(highRes.activeLoops).toHaveLength(12);
    expect(highRes.activeLoops.every((l) => l.installment === 2 || l.installment === 'core')).toBe(true);
  });

  test('filters by tilesetId and bossPhase when specified on loops', () => {
    const manifest = parseMusicManifest({
      version: 1,
      defaultBpm: 120,
      loops: [
        makeLoop({ id: 'generic_zone', context: 'zone', layerRole: 'bed' }),
        makeLoop({ id: 'foundry_pulse', context: 'zone', layerRole: 'pulse', tilesets: ['foundry'] }),
        makeLoop({ id: 'tenement_pulse', context: 'zone', layerRole: 'pulse', tilesets: ['tenement'] }),
        makeLoop({ id: 'boss_p1', context: 'boss', layerRole: 'boss_phase', bossPhase: 1 }),
        makeLoop({ id: 'boss_p2', context: 'boss', layerRole: 'boss_phase', bossPhase: 2 }),
      ],
    });
    const planner = createDynamicMusicPlanner(manifest, 'mid');

    const foundryPlan = planner.plan({
      installment: 1,
      context: 'zone',
      tilesetId: 'foundry',
      tension: 0.5,
      ducked: false,
      barIndex: 0,
      seed: 1,
    });
    expect(foundryPlan.activeLoops.map((l) => l.id).sort()).toEqual(['foundry_pulse', 'generic_zone']);

    const bossP2Plan = planner.plan({
      installment: 1,
      context: 'boss',
      tension: 0.9,
      bossPhase: 2,
      ducked: false,
      barIndex: 0,
      seed: 1,
    });
    expect(bossP2Plan.activeLoops.map((l) => l.id)).toEqual(['boss_p2']);
  });

  test('variation groups hold for `bars` and rotate deterministically without immediate repeats', () => {
    const manifest = parseMusicManifest({
      version: 1,
      defaultBpm: 120,
      loops: [
        makeLoop({ id: 'bed_base', layerRole: 'bed', bars: 4 }),
        makeLoop({
          id: 'lead_var_a',
          layerRole: 'lead',
          variationGroup: 'zone_lead',
          bars: 4,
          weight: 1,
        }),
        makeLoop({
          id: 'lead_var_b',
          layerRole: 'lead',
          variationGroup: 'zone_lead',
          bars: 4,
          weight: 1,
        }),
        makeLoop({
          id: 'lead_var_c',
          layerRole: 'lead',
          variationGroup: 'zone_lead',
          bars: 4,
          weight: 2,
        }),
      ],
    });

    const plannerA = createDynamicMusicPlanner(manifest, 'mid');
    const plannerB = createDynamicMusicPlanner(manifest, 'mid');
    const phraseSelections: string[] = [];

    // Step across 40 bars (10 phrases of 4 bars each)
    for (let bar = 0; bar < 40; bar++) {
      const resA = plannerA.plan({
        installment: 1,
        context: 'zone',
        tension: 0.5,
        ducked: false,
        barIndex: bar,
        seed: 1337,
      });
      const resB = plannerB.plan({
        installment: 1,
        context: 'zone',
        tension: 0.5,
        ducked: false,
        barIndex: bar,
        seed: 1337,
      });

      // Determinism check across independent planner instances
      expect(resA.activeLoops).toEqual(resB.activeLoops);

      const leadLoops = resA.activeLoops.filter((l) => l.variationGroup === 'zone_lead');
      expect(leadLoops).toHaveLength(1);
      const activeVarId = leadLoops[0]?.id ?? '';

      const phraseIdx = Math.floor(bar / 4);
      if (bar % 4 === 0) {
        phraseSelections.push(activeVarId);
      } else {
        // Remains locked for the full 4-bar phrase
        expect(activeVarId).toBe(phraseSelections[phraseIdx]);
      }
    }

    expect(phraseSelections).toHaveLength(10);
    for (let i = 1; i < phraseSelections.length; i++) {
      expect(phraseSelections[i]).not.toBe(phraseSelections[i - 1]);
    }
  });

  test('switching Installment 1 -> 2 evicts Installment 1 decoded buffers and enforces LRU RAM budget', () => {
    const manifest = createSixtyLoopManifest();
    const planner = createDynamicMusicPlanner(manifest, 'mid'); // 48 MB, 8 voices

    // Boot into Installment 1 (8 voices * 2 MB = 16 MB)
    const inst1Plan = planner.plan({
      installment: 1,
      context: 'zone',
      tension: 0.6,
      ducked: false,
      barIndex: 0,
      seed: 7,
    });
    expect(inst1Plan.activeLoops).toHaveLength(8);
    expect(inst1Plan.evictLoopIds).toEqual([]);
    expect(inst1Plan.decodedRamBytes).toBe(16 * BYTES_PER_MB);

    const inst1ResidentIds = planner.getResidentLoopIds();
    expect(inst1ResidentIds).toHaveLength(8);
    expect(inst1ResidentIds.every((id) => id.startsWith('inst1_'))).toBe(true);

    // Switch to Installment 2 -> all Installment 1 buffers must be evicted!
    const inst2Plan = planner.plan({
      installment: 2,
      context: 'zone',
      tension: 0.6,
      ducked: false,
      barIndex: 0,
      seed: 7,
    });
    expect(inst2Plan.activeLoops).toHaveLength(8);
    expect([...inst2Plan.evictLoopIds].sort()).toEqual([...inst1ResidentIds].sort());
    expect(inst2Plan.decodedRamBytes).toBe(16 * BYTES_PER_MB);
    expect(planner.getResidentLoopIds().every((id) => id.startsWith('inst2_'))).toBe(true);

    // LRU RAM cap enforcement within a single installment (low tier: maxRamMB = 32 MB)
    const heavyLoopsManifest = parseMusicManifest({
      version: 1,
      defaultBpm: 120,
      loops: [
        makeLoop({
          id: 'core_shared',
          installment: 'core',
          context: 'hub',
          estimatedDecodedBytes: 8 * BYTES_PER_MB,
        }),
        makeLoop({
          id: 'h1',
          installment: 1,
          context: 'zone',
          layerRole: 'bed',
          estimatedDecodedBytes: 12 * BYTES_PER_MB,
        }),
        makeLoop({
          id: 'h2',
          installment: 1,
          context: 'zone',
          layerRole: 'pulse',
          estimatedDecodedBytes: 12 * BYTES_PER_MB,
        }),
        makeLoop({
          id: 'h3',
          installment: 1,
          context: 'extraction',
          layerRole: 'bed',
          estimatedDecodedBytes: 12 * BYTES_PER_MB,
        }),
      ],
    });
    const lowPlanner = createDynamicMusicPlanner(heavyLoopsManifest, 'low'); // 32 MB max
    lowPlanner.plan({ installment: 1, context: 'hub', tension: 0.5, ducked: false, barIndex: 0, seed: 1 });
    expect(lowPlanner.getDecodedRamBytes()).toBe(8 * BYTES_PER_MB);

    // Load 24 MB of zone loops -> total 32 MB (8 + 12 + 12)
    lowPlanner.plan({ installment: 1, context: 'zone', tension: 0.5, ducked: false, barIndex: 1, seed: 1 });
    expect(lowPlanner.getDecodedRamBytes()).toBe(32 * BYTES_PER_MB);

    // Load extraction (12 MB) -> must evict oldest LRU buffer ('core_shared') to stay <= 32 MB
    const extractPlan = lowPlanner.plan({
      installment: 1,
      context: 'extraction',
      tension: 0.5,
      ducked: false,
      barIndex: 2,
      seed: 1,
    });
    expect(extractPlan.evictLoopIds).toContain('core_shared');
    expect(extractPlan.decodedRamBytes).toBeLessThanOrEqual(32 * BYTES_PER_MB);
  });
});
