import { describe, expect, test, vi } from 'vitest';
import { SECTOR1_ENEMY_SOUNDS } from '../../../src/engine/audio/sector1EnemySounds';
import { SECTOR2_SOUNDS } from '../../../src/engine/audio/sector2SoundSets';
import { SECTOR3_SOUNDS } from '../../../src/engine/audio/sector3SoundSets';
import {
  SECTOR4_ALL_BOSS_IDS,
  SECTOR4_DESIGN_ZZFX_TUPLES,
  SECTOR4_ENEMY_IDS,
  SECTOR4_EVENT_SOUNDS,
  SECTOR4_SOUNDS,
} from '../../../src/engine/audio/sector4SoundSets';
import {
  SECTOR5_ALL_BOSS_IDS,
  SECTOR5_DESIGN_ZZFX_TUPLES,
  SECTOR5_ENEMY_IDS,
  SECTOR5_EVENT_SOUNDS,
  SECTOR5_SOUNDS,
  SOVEREIGN_COLLAPSE_MIN_GAP_TICKS,
} from '../../../src/engine/audio/sector5SoundSets';
import { type AudioRoutingEvent, EVENT_SOUNDS, resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { type BuildSamples, levels, renderSound } from '../../../src/engine/audio/synth';
import { ACT4_ENEMY_ROSTER, ACT4_ZONE_BOSS_IDS } from '../../../src/sim/enemies/act4BleachRoster';
import {
  ACT5_ENEMY_ROSTER,
  ACT5_FINALE_BOSS_ID,
  ACT5_ZONE_BOSS_IDS,
} from '../../../src/sim/enemies/act5CollapseRoster';

// zzfx opens an AudioContext on import; only its pure sample builder is used here.
vi.stubGlobal('AudioContext', class {});
const { ZZFX } = await import('zzfx');
const build: BuildSamples = (...params) => ZZFX.buildSamples(...params);
const ENEMY_ACTIONS = ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'] as const;
const BOSS_ACTIONS = ['telegraph', 'attack', 'phase', 'death'] as const;

/** The simulation does not emit Sector IV and V abilities yet, so its event type does not list them. */
const ability = (archetype: string, action: string) =>
  ({ type: 'enemy_ability', archetype, action, x: 0, z: 0 }) as unknown as AudioRoutingEvent;

describe('Sector IV and V enemy and boss sound sets', () => {
  test('ids match the simulation rosters', () => {
    expect([...SECTOR4_ENEMY_IDS].sort()).toEqual(Object.keys(ACT4_ENEMY_ROSTER).sort());
    expect([...SECTOR5_ENEMY_IDS].sort()).toEqual(Object.keys(ACT5_ENEMY_ROSTER).sort());
    expect(SECTOR4_ALL_BOSS_IDS).toEqual(expect.arrayContaining([...ACT4_ZONE_BOSS_IDS]));
    expect(SECTOR5_ALL_BOSS_IDS).toEqual(
      expect.arrayContaining([...ACT5_ZONE_BOSS_IDS, ACT5_FINALE_BOSS_ID]),
    );
  });

  test('every enemy and boss action has its own registered sound', () => {
    for (const id of [...SECTOR4_ENEMY_IDS, ...SECTOR5_ENEMY_IDS]) {
      const names = ENEMY_ACTIONS.map((a) => EVENT_SOUNDS[`${a}:${id}`]);
      expect(new Set(names).size, id).toBe(ENEMY_ACTIONS.length);
      for (const name of names) expect(SOUNDS[String(name)], `${id} -> ${name}`).toBeDefined();
    }
    for (const id of [...SECTOR4_ALL_BOSS_IDS, ...SECTOR5_ALL_BOSS_IDS]) {
      for (const a of BOSS_ACTIONS) {
        expect(SOUNDS[String(EVENT_SOUNDS[`${a}:${id}`])], `${a}:${id}`).toBeDefined();
        expect(EVENT_SOUNDS[`boss:${a}:${id}`]).toBe(EVENT_SOUNDS[`${a}:${id}`]);
      }
    }
    const targets = Object.values({ ...SECTOR4_EVENT_SOUNDS, ...SECTOR5_EVENT_SOUNDS });
    for (const name of Object.keys({ ...SECTOR4_SOUNDS, ...SECTOR5_SOUNDS })) {
      expect(targets, `${name} is never triggered`).toContain(name);
    }
  });

  test('sound names do not overwrite another sector', () => {
    const earlier = new Set([
      ...Object.keys(SECTOR1_ENEMY_SOUNDS),
      ...Object.keys(SECTOR2_SOUNDS),
      ...Object.keys(SECTOR3_SOUNDS),
      ...Object.keys(SECTOR4_SOUNDS),
    ]);
    for (const k of Object.keys(SECTOR5_SOUNDS)) expect(earlier.has(k), k).toBe(false);
    for (const k of Object.keys(SECTOR4_SOUNDS)) expect(SOUNDS[k]).toBe(SECTOR4_SOUNDS[k]);
  });

  test('signature cues keep the specified parameters, polyphony caps and gain ceilings', () => {
    const caps: Record<string, [maxPerFrame: number, gain: number]> = {
      drafting_aggro: [2, 0.3],
      drafting_attack: [4, 0.35],
      warden_telegraph: [2, 0.4],
      warden_pulse: [1, 0.45],
      vellum_ambush: [3, 0.3],
      auditor_drain: [2, 0.35],
      colossus_shock: [1, 0.6],
      weaver_blink: [3, 0.3],
      arbiter_barrage: [2, 0.35],
      hound_pounce: [3, 0.4],
      wraith_phase: [1, 0.55],
      sovereign_collapse: [1, 0.7],
    };
    const tuples = { ...SECTOR4_DESIGN_ZZFX_TUPLES, ...SECTOR5_DESIGN_ZZFX_TUPLES };
    expect(Object.keys(tuples).sort()).toEqual(Object.keys(caps).sort());
    for (const [name, [max, gain]] of Object.entries(caps)) {
      const def = SOUNDS[name];
      expect(def?.maxPerFrame, name).toBe(max);
      expect(def?.gain, name).toBeLessThanOrEqual(gain);
      const [volume, , freq, attack, sustain, release, shape, shapeCurve] =
        tuples[name as keyof typeof tuples];
      expect(
        def?.layers.some(
          (l) =>
            'zzfx' in l &&
            Object.entries({ volume, freq, attack, sustain, release, shape, shapeCurve }).every(
              ([k, v]) => l.zzfx[k as 'freq'] === v,
            ),
        ),
        `${name} carries its design tuple`,
      ).toBe(true);
    }
  });

  test('every cue renders with the real ZzFX: audible, finite, bounded and repeatable', () => {
    for (const [name, def] of Object.entries({ ...SECTOR4_SOUNDS, ...SECTOR5_SOUNDS })) {
      const a = renderSound(def, 44100, 99, build);
      expect(a.every(Number.isFinite), `${name} finite`).toBe(true);
      const lv = levels(a);
      expect(lv.peak, name).toBeLessThanOrEqual(1.0001);
      expect(lv.rms, `${name} is close to silent`).toBeGreaterThan(0.01);
      expect(a.length / 44100, `${name} length`).toBeLessThan(5);
      expect(renderSound(def, 44100, 99, build)).toEqual(a);
    }
  });

  test('Drafting drone fires volley', () => {
    expect(resolveSound({ type: 'attack', kind: 'drone', archetype: 'drafting_drone', x: 0, z: 0 })).toBe(
      'drafting_attack',
    );
  });

  test('Ink Colossus unleashes high-voltage arc', () => {
    expect(
      resolveSound({ type: 'phase', kind: 'understudy', archetype: 'ink_colossus', phase: 2, x: 0, z: 0 }),
    ).toBe('colossus_shock');
  });

  test('Synaptic Weaver triggers quantum blink', () => {
    expect(resolveSound(ability('synaptic_weaver', 'blink'))).toBe('weaver_blink');
  });

  test('Pale Sovereign initiates singularity collapse', () => {
    for (const archetype of ['pale_sovereign', 'wet_room_interlocutor']) {
      expect(resolveSound(ability(archetype, 'singularity_core_overload'))).toBe('sovereign_collapse');
    }
    expect(SOUNDS.sovereign_collapse?.minGapTicks).toBe(SOVEREIGN_COLLAPSE_MIN_GAP_TICKS);
  });
});
