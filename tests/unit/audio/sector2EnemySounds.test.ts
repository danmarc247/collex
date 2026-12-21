import { describe, expect, test } from 'vitest';
import {
  COBALT_LEVIATHAN_PHASE_MIN_GAP_TICKS,
  SECTOR2_ALL_BOSS_IDS,
  SECTOR2_BASE_ENEMY_KINDS,
  SECTOR2_DESIGN_ZZFX_TUPLES,
  SECTOR2_EVENT_SOUNDS,
  SECTOR2_SOUNDS,
} from '../../../src/engine/audio/sector2SoundSets';
import {
  type AudioRoutingEvent,
  EVENT_SOUNDS,
  eventKeys,
  resolveSound,
  SOUNDS,
  zzfxArray,
} from '../../../src/engine/audio/sounds';
import { type BuildSamples, levels, renderSound } from '../../../src/engine/audio/synth';

const nodeZzfxBuild: BuildSamples = (...params) => {
  expect(params).toHaveLength(21);
  const volume = params[0] ?? 1;
  const freq = Math.max(20, params[2] ?? 220);
  const attack = Math.max(0, params[3] ?? 0);
  const sustain = Math.max(0, params[4] ?? 0);
  const release = Math.max(0.01, params[5] ?? 0.1);
  const dur = Math.max(0.02, attack + sustain + release);
  const len = Math.max(512, Math.floor(dur * 44100));
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / 44100;
    const env = 1 - i / len;
    out[i] = Math.sin(2 * Math.PI * freq * t) * volume * env;
  }
  return out;
};

describe('Sector 2 Foundry & Ferrofluid Enemy & Boss ZzFX Sound Sets', () => {
  test('design ZzFX tuples match exact parameters and normalize to 21-slot zzfxArray', () => {
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.aggro_foundry_smelter).toEqual([0.3, 120, 0.05, 0.4, 0.3, 1, 0, 0.1]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.attack_foundry_smelter).toEqual([
      0.6, 80, 0.02, 0.2, 0.4, 3, -0.2, 0.2,
    ]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.telegraph_ferrofluid_hound).toEqual([
      0.25, 440, 0.01, 0.1, 0.15, 0, 0.3, 0.05,
    ]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.attack_ferrofluid_hound).toEqual([
      0.5, 320, 0.01, 0.15, 0.2, 1, 0.1, 0.1,
    ]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.attack_sodium_arc_drone).toEqual([
      0.45, 1200, 0.005, 0.08, 0.1, 3, 0.5, 0.3,
    ]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.attack_slag_brute).toEqual([0.8, 55, 0.05, 0.3, 0.6, 2, -0.4, 0.05]);
    expect(SECTOR2_DESIGN_ZZFX_TUPLES.phase_cobalt_leviathan).toEqual([
      1.0, 40, 0.1, 1.2, 1.5, 2, -0.6, 0.02,
    ]);

    for (const [soundId, tuple] of Object.entries(SECTOR2_DESIGN_ZZFX_TUPLES)) {
      const def = SECTOR2_SOUNDS[soundId];
      expect(def, `missing SECTOR2_SOUNDS.${soundId}`).toBeDefined();
      const firstLayer = def?.layers[0];
      expect(firstLayer && 'zzfx' in firstLayer).toBe(true);
      if (firstLayer && 'zzfx' in firstLayer) {
        const arr = zzfxArray(firstLayer.zzfx);
        expect(arr).toHaveLength(21);
        expect(arr[0]).toBe(tuple[0]);
        expect(arr[1]).toBe(0);
        expect(arr[2]).toBe(tuple[1]);
        expect(arr[3]).toBe(tuple[2]);
        expect(arr[4]).toBe(tuple[3]);
        expect(arr[5]).toBe(tuple[4]);
        expect(arr[6]).toBe(tuple[5]);
        expect(arr[8]).toBe(tuple[6]);
      }
      expect(def?.pitchVar).toBe(tuple[7]);
    }
  });

  test('every Sector 2 archetype and boss cue merges into SOUNDS/EVENT_SOUNDS and synthesizes deterministically', () => {
    const ACTIONS = ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'] as const;
    for (const kind of SECTOR2_BASE_ENEMY_KINDS) {
      for (const action of ACTIONS) {
        const soundId = `${action}_${kind}`;
        expect(SOUNDS[soundId], `SOUNDS.${soundId}`).toBeDefined();
        expect(EVENT_SOUNDS[`${action}:${kind}`]).toBe(soundId);
        const def = SOUNDS[soundId];
        if (!def) continue;
        expect(def.gain).toBeGreaterThan(0);
        expect(def.gain).toBeLessThanOrEqual(1.0);
        const a = renderSound(def, 44100, 7, nodeZzfxBuild);
        const b = renderSound(def, 44100, 7, nodeZzfxBuild);
        expect(a).toEqual(b);
        expect(levels(a).peak).toBeGreaterThan(0);
      }
    }

    for (const bossId of SECTOR2_ALL_BOSS_IDS) {
      for (const action of ['telegraph', 'attack', 'phase', 'death'] as const) {
        expect(SECTOR2_EVENT_SOUNDS[`${action}:${bossId}`]).toBe(`${action}_cobalt_leviathan`);
        expect(SECTOR2_EVENT_SOUNDS[`boss:${action}:${bossId}`]).toBe(`${action}_cobalt_leviathan`);
      }
    }

    const phaseDef = SOUNDS.phase_cobalt_leviathan;
    expect(phaseDef).toBeDefined();
    expect(phaseDef?.gain).toBe(1.0);
    expect(phaseDef?.maxPerFrame).toBe(1);
    expect(phaseDef?.minGapTicks).toBe(COBALT_LEVIATHAN_PHASE_MIN_GAP_TICKS);
    expect(COBALT_LEVIATHAN_PHASE_MIN_GAP_TICKS).toBe(48);
    if (phaseDef) {
      const buf = renderSound(phaseDef, 44100, 17, nodeZzfxBuild);
      expect(buf.length).toBeGreaterThan(2048);
      expect(levels(buf).rms).toBeGreaterThan(0);
    }
  });

  test('eventKeys prioritizes archetype before base kind and routes enemy_ability cues', () => {
    expect(
      eventKeys({
        type: 'attack',
        kind: 'heretic',
        archetype: 'foundry_smelter',
        x: 0,
        z: 0,
      }),
    ).toEqual(['attack:foundry_smelter', 'attack:heretic', 'attack']);

    expect(
      resolveSound({
        type: 'attack',
        kind: 'heretic',
        archetype: 'foundry_smelter',
        x: 0,
        z: 0,
      }),
    ).toBe('attack_foundry_smelter');

    expect(
      resolveSound({
        type: 'phase',
        kind: 'understudy',
        archetype: 'cobalt_leviathan',
        phase: 2,
        x: 0,
        z: 0,
      }),
    ).toBe('phase_cobalt_leviathan');

    const abilities: ReadonlyArray<
      readonly [
        'foundry_smelter' | 'ferrofluid_hound' | 'sodium_arc_drone' | 'slag_brute',
        'crucible' | 'lunge' | 'chain_arc' | 'armor_slam',
        string,
      ]
    > = [
      ['foundry_smelter', 'crucible', 'attack_foundry_smelter'],
      ['ferrofluid_hound', 'lunge', 'attack_ferrofluid_hound'],
      ['sodium_arc_drone', 'chain_arc', 'attack_sodium_arc_drone'],
      ['slag_brute', 'armor_slam', 'attack_slag_brute'],
    ];

    for (const [archetype, action, expected] of abilities) {
      const ev: AudioRoutingEvent = { type: 'enemy_ability', archetype, action, x: 1, z: 2 };
      expect(resolveSound(ev)).toBe(expected);
    }
  });
});
