import { describe, expect, test } from 'vitest';
import {
  CHROME_DREADNOUGHT_PHASE_MIN_GAP_TICKS,
  SECTOR3_ALL_BOSS_IDS,
  SECTOR3_BASE_ENEMY_KINDS,
  SECTOR3_DESIGN_ZZFX_TUPLES,
  SECTOR3_EVENT_SOUNDS,
  SECTOR3_ROSTER_ENEMY_ALIASES,
  SECTOR3_SOUNDS,
} from '../../../src/engine/audio/sector3SoundSets';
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

describe('Sector 3 Gallery & Optic Enemy & Boss ZzFX Sound Sets', () => {
  test('design ZzFX tuples match exact spec parameters and normalize to 21-slot zzfxArray', () => {
    expect(SECTOR3_DESIGN_ZZFX_TUPLES.aggro_refractive_suppressor).toEqual([
      0.35, 1800, 0.02, 0.3, 0.3, 0, 0.1, 0.1,
    ]);
    expect(SECTOR3_DESIGN_ZZFX_TUPLES.attack_prism_optic_projector).toEqual([
      0.5, 2400, 0.01, 0.2, 0.25, 3, 0.2, 0.15,
    ]);
    expect(SECTOR3_DESIGN_ZZFX_TUPLES.attack_optic_flanker).toEqual([
      0.4, 1600, 0.01, 0.1, 0.15, 1, 0.4, 0.1,
    ]);
    expect(SECTOR3_DESIGN_ZZFX_TUPLES.attack_monolith_melee_warden).toEqual([
      0.75, 90, 0.03, 0.25, 0.5, 2, -0.3, 0.08,
    ]);
    expect(SECTOR3_DESIGN_ZZFX_TUPLES.phase_chrome_dreadnought).toEqual([
      1.0, 60, 0.1, 1.2, 1.5, 0, -0.5, 0.03,
    ]);

    for (const [soundId, tuple] of Object.entries(SECTOR3_DESIGN_ZZFX_TUPLES)) {
      const def = SECTOR3_SOUNDS[soundId];
      expect(def, `missing SECTOR3_SOUNDS.${soundId}`).toBeDefined();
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

  test('enforces spec gain ceilings and maxPerFrame polyphony caps', () => {
    expect(SECTOR3_SOUNDS.aggro_refractive_suppressor?.gain).toBeLessThanOrEqual(0.4);
    expect(SECTOR3_SOUNDS.aggro_refractive_suppressor?.maxPerFrame).toBe(3);

    expect(SECTOR3_SOUNDS.attack_prism_optic_projector?.gain).toBeLessThanOrEqual(0.6);
    expect(SECTOR3_SOUNDS.attack_prism_optic_projector?.maxPerFrame).toBe(3);

    expect(SECTOR3_SOUNDS.attack_optic_flanker?.gain).toBeLessThanOrEqual(0.5);
    expect(SECTOR3_SOUNDS.attack_optic_flanker?.maxPerFrame).toBe(4);

    expect(SECTOR3_SOUNDS.attack_monolith_melee_warden?.gain).toBeLessThanOrEqual(0.8);
    expect(SECTOR3_SOUNDS.attack_monolith_melee_warden?.maxPerFrame).toBe(2);

    expect(SECTOR3_SOUNDS.phase_chrome_dreadnought?.gain).toBe(1.0);
    expect(SECTOR3_SOUNDS.phase_chrome_dreadnought?.maxPerFrame).toBe(1);
    expect(SECTOR3_SOUNDS.phase_chrome_dreadnought?.minGapTicks).toBe(CHROME_DREADNOUGHT_PHASE_MIN_GAP_TICKS);
    expect(CHROME_DREADNOUGHT_PHASE_MIN_GAP_TICKS).toBe(48);
  });

  test('every Sector 3 archetype, sim alias, and boss cue merges into SOUNDS/EVENT_SOUNDS and synthesizes deterministically', () => {
    const ACTIONS = ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'] as const;

    for (const enemy of SECTOR3_BASE_ENEMY_KINDS) {
      for (const action of ACTIONS) {
        const key = `${action}:${enemy}`;
        const soundName = SECTOR3_EVENT_SOUNDS[key];
        expect(soundName, `missing SECTOR3_EVENT_SOUNDS[${key}]`).toBeDefined();
        expect(EVENT_SOUNDS[key], `missing EVENT_SOUNDS[${key}]`).toBeDefined();
        if (soundName) {
          expect(SOUNDS[soundName], `missing SOUNDS[${soundName}]`).toBeDefined();
        }
      }
    }

    for (const [simKind, canonical] of Object.entries(SECTOR3_ROSTER_ENEMY_ALIASES)) {
      for (const action of ACTIONS) {
        const key = `${action}:${simKind}`;
        expect(EVENT_SOUNDS[key], `missing alias EVENT_SOUNDS[${key}]`).toBe(`${action}_${canonical}`);
      }
    }

    for (const bossId of SECTOR3_ALL_BOSS_IDS) {
      for (const eventType of ['telegraph', 'attack', 'phase', 'death'] as const) {
        const directKey = `${eventType}:${bossId}`;
        const namespacedKey = `boss:${eventType}:${bossId}`;
        expect(EVENT_SOUNDS[directKey], `missing ${directKey}`).toBeDefined();
        expect(EVENT_SOUNDS[namespacedKey], `missing ${namespacedKey}`).toBeDefined();
      }
    }

    // Verify deterministic synthesis on all Sector 3 sounds
    for (const [id, def] of Object.entries(SECTOR3_SOUNDS)) {
      const a = renderSound(def, 44100, 777, nodeZzfxBuild);
      const b = renderSound(def, 44100, 777, nodeZzfxBuild);
      expect(a.length, `empty buffer for ${id}`).toBeGreaterThan(0);
      expect(a).toEqual(b);
      const lv = levels(a);
      expect(Number.isFinite(lv.peak), `non-finite peak for ${id}`).toBe(true);
      expect(lv.peak, `silent buffer for ${id}`).toBeGreaterThan(0);
      expect(lv.peak, `clipped buffer for ${id}`).toBeLessThanOrEqual(1.0001);
    }
  });

  test('Prism Caster Attack Audio Trigger: firing and refracting play the laser focus sound, 3 at most', () => {
    const at = { x: 0, z: 0 };
    const events: AudioRoutingEvent[] = [
      { type: 'attack', kind: 'drone', archetype: 'prism_caster', ...at },
      { type: 'enemy_ability', archetype: 'prism_caster', action: 'bolt_refraction', ...at },
    ];
    for (const event of events) expect(resolveSound(event)).toBe('attack_prism_optic_projector');
    const def = SECTOR3_SOUNDS.attack_prism_optic_projector;
    expect(def?.gain).toBeLessThanOrEqual(0.6);
    expect(def?.maxPerFrame).toBeLessThanOrEqual(3);
  });

  // Scenario: Chrome Dreadnought Phase Shift Harmonic Hum
  test('resolves Sector 3 optic projector attack and Chrome Dreadnought phase shift via event routing', () => {
    const projectorAttack: AudioRoutingEvent = {
      type: 'attack',
      kind: 'drone',
      archetype: 'prism_optic_projector',
      x: 0,
      z: 0,
    };
    expect(eventKeys(projectorAttack)[0]).toBe('attack:prism_optic_projector');
    expect(resolveSound(projectorAttack)).toBe('attack_prism_optic_projector');

    const bossPhase: AudioRoutingEvent = {
      type: 'phase',
      kind: 'understudy',
      archetype: 'chrome_dreadnought',
      phase: 2,
      x: 0,
      z: 0,
    };
    expect(resolveSound(bossPhase)).toBe('phase_chrome_dreadnought');
    expect(SECTOR3_SOUNDS.phase_chrome_dreadnought).toMatchObject({ gain: 1, maxPerFrame: 1 });

    const simSentinelAggro: AudioRoutingEvent = {
      type: 'aggro',
      kind: 'heretic',
      archetype: 'refractive_sentinel',
      x: 0,
      z: 0,
    };
    expect(resolveSound(simSentinelAggro)).toBe('aggro_refractive_suppressor');
  });
});
