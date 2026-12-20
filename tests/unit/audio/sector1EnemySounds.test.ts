import { describe, expect, test } from 'vitest';
import {
  SECTOR1_BASE_ENEMY_KINDS,
  SECTOR1_ENEMY_EVENT_SOUNDS,
  SECTOR1_ENEMY_SOUNDS,
  SECTOR1_RARE_AFFIX_IDS,
} from '../../../src/engine/audio/sector1EnemySounds';
import { EVENT_SOUNDS, eventKeys, SOUNDS, zzfxArray } from '../../../src/engine/audio/sounds';
import { levels, renderSound } from '../../../src/engine/audio/synth';

const resolveSoundId = (keys: string[]): string | undefined => {
  for (const key of keys) {
    const entry = EVENT_SOUNDS[key];
    if (typeof entry === 'string') return entry;
    if (Array.isArray(entry) && entry[0]) return entry[0];
  }
  return undefined;
};

describe('Sector 1 base enemy sound sets', () => {
  const ACTIONS = ['aggro', 'attack', 'hurt', 'move'] as const;

  test.each(SECTOR1_BASE_ENEMY_KINDS)(
    '%s defines aggro, attack, hurt, move, telegraph, and death cues with valid synthesis layers',
    (kind) => {
      for (const action of ACTIONS) {
        const id = `${action}_${kind}`;
        const def = SOUNDS[id];
        expect(def, id).toBeDefined();
        expect(def?.layers.length ?? 0).toBeGreaterThan(0);
        expect(def?.gain ?? 0).toBeGreaterThan(0);
        expect(def?.gain ?? 2).toBeLessThanOrEqual(1);
        for (const layer of def?.layers ?? []) {
          if ('zzfx' in layer) expect(zzfxArray(layer.zzfx)).toHaveLength(21);
        }

        const keys = eventKeys({ type: action, kind, x: 2, z: 3 });
        expect(keys[0]).toBe(`${action}:${kind}`);
        expect(resolveSoundId(keys)).toBe(id);
      }

      // Existing telegraph and death cues remain wired for every Sector 1 base archetype.
      expect(SOUNDS[`telegraph_${kind}`]).toBeDefined();
      expect(SOUNDS[`death_${kind}`]).toBeDefined();
      expect(
        resolveSoundId(
          eventKeys({
            type: 'telegraph',
            entity: 1,
            kind,
            x: 0,
            z: 0,
            angle: 0,
            arc: 1,
            range: 2,
            steps: 20,
          }),
        ),
      ).toBe(`telegraph_${kind}`);
      expect(resolveSoundId(eventKeys({ type: 'death', entity: 1, kind, x: 0, z: 0, elite: false }))).toBe(
        `death_${kind}`,
      );
    },
  );

  test('quiet movement cues stay below attack gain and cap polyphony', () => {
    for (const kind of SECTOR1_BASE_ENEMY_KINDS) {
      const move = SOUNDS[`move_${kind}`];
      const attack = SOUNDS[`attack_${kind}`];
      expect(move?.gain ?? 1).toBeLessThan(attack?.gain ?? 0);
      expect(move?.maxPerFrame ?? 99).toBeLessThanOrEqual(4);
    }
  });
});

describe('Sector 1 Boss (ochre_sovereign) sound set', () => {
  const BOSS_CUES = [
    ['telegraph', 'telegraph_ochre_sovereign', 0.6, 0.6],
    ['attack', 'attack_ochre_sovereign', 0.85, 0.5],
    ['phase', 'phase_ochre_sovereign', 0.95, 0.82],
    ['death', 'death_ochre_sovereign', 1.1, 0.9],
  ] as const;

  test.each(BOSS_CUES)(
    'ochre_sovereign %s resolves to %s with expected gain (%s) and reverb (%s)',
    (action, soundId, expectedGain, expectedReverb) => {
      const def = SOUNDS[soundId];
      if (!def) throw new Error(`${soundId} missing`);
      expect(def.gain).toBeCloseTo(expectedGain, 2);
      expect(def.reverb).toBeCloseTo(expectedReverb, 2);
      expect(def.maxPerFrame).toBe(1);
      expect(def.layers.length).toBeGreaterThanOrEqual(3);

      const bossEventKeys = eventKeys({ type: 'boss', action, kind: 'ochre_sovereign', x: 0, z: 0 });
      expect(bossEventKeys[0]).toBe(`boss:${action}:ochre_sovereign`);
      expect(resolveSoundId(bossEventKeys)).toBe(soundId);

      const directKeys = eventKeys({ type: action, kind: 'ochre_sovereign', x: 0, z: 0 });
      expect(resolveSoundId(directKeys)).toBe(soundId);

      const buf = renderSound(def, 44100, 11);
      expect(buf.length).toBeGreaterThan(4000);
      expect(levels(buf).peak).toBeGreaterThan(0);
    },
  );
});

describe('Sector 1 Rare Elite affix sound cues', () => {
  test.each(SECTOR1_RARE_AFFIX_IDS)('affix %s defines affix_%s and routes via affix:<id>', (affix) => {
    const id = `affix_${affix}`;
    const def = SOUNDS[id];
    expect(def, id).toBeDefined();
    expect(def?.layers.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(def?.gain ?? 0).toBeGreaterThanOrEqual(0.35);
    expect(def?.gain ?? 1).toBeLessThanOrEqual(0.75);
    expect(def?.maxPerFrame ?? 99).toBeLessThanOrEqual(2);

    const keys = eventKeys({ type: 'affix', affix, x: 4, z: -2 });
    expect(keys[0]).toBe(`affix:${affix}`);
    expect(resolveSoundId(keys)).toBe(id);
  });

  test('every Sector 1 sound and event alias is merged into SOUNDS and EVENT_SOUNDS', () => {
    for (const id of Object.keys(SECTOR1_ENEMY_SOUNDS)) {
      expect(SOUNDS[id], id).toBeDefined();
    }
    for (const [key, target] of Object.entries(SECTOR1_ENEMY_EVENT_SOUNDS)) {
      expect(EVENT_SOUNDS[key], key).toBe(target);
      expect(SOUNDS[target], `${key} -> ${target}`).toBeDefined();
    }
  });
});
