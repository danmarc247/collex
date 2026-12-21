import { describe, expect, test, vi } from 'vitest';
import {
  SECTOR1_BOSS_SOUND_BY_ZONE,
  SECTOR1_BOSS_SOUNDS,
  SECTOR1_ZONE_BOSS_SOUND_IDS,
} from '../../../src/engine/audio/sector1BossSounds';
import { EVENT_SOUNDS, resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { type BuildSamples, levels, renderSound } from '../../../src/engine/audio/synth';
import { SECTOR1_ZONE_BOSS_IDS } from '../../../src/sim/systems/bossChoreography';

// zzfx opens an AudioContext on import; only its pure sample builder is used here.
vi.stubGlobal('AudioContext', class {});
const { ZZFX } = await import('zzfx');
const build: BuildSamples = (...params) => ZZFX.buildSamples(...params);

describe('Sector I boss sounds', () => {
  test('every Sector I zone boss has four cues of its own', () => {
    expect(Object.keys(SECTOR1_BOSS_SOUND_BY_ZONE).sort()).toEqual([...SECTOR1_ZONE_BOSS_IDS].sort());
    const names = SECTOR1_ZONE_BOSS_SOUND_IDS.flatMap((id) =>
      ['telegraph', 'attack', 'phase', 'death'].map((action) => {
        const name = String(EVENT_SOUNDS[`${action}:${id}`]);
        expect(SOUNDS[name], `${action}:${id}`).toBeDefined();
        expect(EVENT_SOUNDS[`boss:${action}:${id}`]).toBe(name);
        return name;
      }),
    );
    expect(new Set(names).size).toBe(12);
  });

  test('the shared boss body notices, takes hits and walks with its own cues', () => {
    for (const type of ['aggro', 'hurt', 'move'] as const) {
      expect(resolveSound({ type, kind: 'understudy', x: 0, z: 0 })).toBe(`${type}_understudy`);
    }
  });

  test('every cue renders audible, finite, bounded and repeatable', () => {
    for (const [name, def] of Object.entries(SECTOR1_BOSS_SOUNDS)) {
      const a = renderSound(def, 44100, 7, build);
      expect(a.every(Number.isFinite), `${name} finite`).toBe(true);
      const lv = levels(a);
      expect(lv.peak, name).toBeLessThanOrEqual(1.0001);
      expect(lv.rms, `${name} is close to silent`).toBeGreaterThan(0.01);
      expect(a.length / 44100, `${name} length`).toBeLessThan(5);
      expect(renderSound(def, 44100, 7, build)).toEqual(a);
    }
  });
});
