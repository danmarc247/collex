import { describe, expect, test } from 'vitest';
import {
  EVENT_SOUNDS,
  eventKeys,
  type FurnitureMaterial,
  furnitureMaterial,
  SOUNDS,
  zzfxArray,
} from '../../../src/engine/audio/sounds';
import { levels, renderSound } from '../../../src/engine/audio/synth';

const resolveSoundId = (keys: string[]): string | undefined => {
  for (const key of keys) {
    const entry = EVENT_SOUNDS[key];
    if (typeof entry === 'string') return entry;
    if (Array.isArray(entry) && entry[0]) return entry[0];
  }
  return undefined;
};

describe('drop audio escalation (drop_t1..drop_t6)', () => {
  const TIERS = [1, 2, 3, 4, 5, 6] as const;

  test('gain escalates strictly monotonically from drop_t1 (<= 0.24) to drop_t6 (>= 0.90)', () => {
    const gains = TIERS.map((tier) => {
      const def = SOUNDS[`drop_t${tier}`];
      expect(def, `drop_t${tier} defined`).toBeDefined();
      return def?.gain ?? 0;
    });

    expect(gains[0]).toBeLessThanOrEqual(0.24);
    expect(gains[0]).toBeCloseTo(0.2, 2);
    expect(gains[1]).toBeCloseTo(0.34, 2);
    expect(gains[2]).toBeCloseTo(0.48, 2);
    expect(gains[3]).toBeCloseTo(0.64, 2);
    expect(gains[4]).toBeCloseTo(0.8, 2);
    expect(gains[5]).toBeGreaterThanOrEqual(0.9);
    expect(gains[5]).toBeCloseTo(0.95, 2);

    for (let i = 1; i < gains.length; i++) {
      expect(gains[i]).toBeGreaterThan(gains[i - 1] ?? 0);
    }
  });

  test('reverb and delay tail prominence escalate monotonically with tier', () => {
    const defs = TIERS.map((tier) => SOUNDS[`drop_t${tier}`]);
    for (let i = 1; i < defs.length; i++) {
      expect(defs[i]?.reverb ?? 0).toBeGreaterThan(defs[i - 1]?.reverb ?? 0);
      expect(defs[i]?.delay ?? 0).toBeGreaterThan(defs[i - 1]?.delay ?? 0);
    }
  });

  test('drop_t6 carries a multi-layer sub-bass + high-clarity tail with maxPerFrame === 1', () => {
    const t6 = SOUNDS.drop_t6;
    expect(t6).toBeDefined();
    expect(t6?.maxPerFrame).toBe(1);
    expect(t6?.layers.length).toBeGreaterThanOrEqual(3);

    const hasSubBass = t6?.layers.some((layer) => 'zzfx' in layer && (layer.zzfx.freq ?? 999) <= 60);
    const hasHighClarityTail = t6?.layers.some(
      (layer) => ('zzfx' in layer && (layer.zzfx.freq ?? 0) >= 1500) || 'noise' in layer,
    );
    expect(hasSubBass).toBe(true);
    expect(hasHighClarityTail).toBe(true);

    for (const tier of TIERS) {
      const keys = eventKeys({ type: 'drop', entity: tier, tier, what: 'item', x: 0, z: 0 });
      expect(resolveSoundId(keys)).toBe(`drop_t${tier}`);
    }
  });
});

describe('non-intrusive secondary drop cues', () => {
  const SECONDARY = [
    ['scrip', 'drop_scrip', 0.16],
    ['tape', 'drop_tape', 0.17],
    ['stim', 'drop_stim', 0.18],
    ['redaction', 'drop_redaction', 0.19],
    ['augment', 'drop_augment', 0.2],
  ] as const;

  test('all 5 secondary drop cues are distinct, <= 0.20 gain, maxPerFrame <= 2, and strictly quieter than drop_t2', () => {
    const dropT2Gain = SOUNDS.drop_t2?.gain ?? 0;
    expect(dropT2Gain).toBeGreaterThan(0.2);

    const seenSoundIds = new Set<string>();
    for (const [what, expectedId, expectedGain] of SECONDARY) {
      const def = SOUNDS[expectedId];
      expect(def, expectedId).toBeDefined();
      expect(def?.gain).toBeCloseTo(expectedGain, 2);
      expect(def?.gain ?? 1).toBeLessThanOrEqual(0.2);
      expect(def?.gain ?? 1).toBeLessThan(dropT2Gain);
      expect(def?.maxPerFrame ?? 99).toBeLessThanOrEqual(2);
      expect(def?.layers.length ?? 0).toBeGreaterThan(0);

      for (const layer of def?.layers ?? []) {
        if ('zzfx' in layer) expect(zzfxArray(layer.zzfx)).toHaveLength(21);
      }

      const keys =
        what === 'augment'
          ? eventKeys({ type: 'drop', what: 'augment', tier: 0, x: 1, z: 2 })
          : eventKeys({ type: 'drop', entity: 9, what, tier: 0, x: 1, z: 2 });
      expect(resolveSoundId(keys)).toBe(expectedId);
      seenSoundIds.add(expectedId);
    }

    expect(seenSoundIds.size).toBe(SECONDARY.length);
  });
});

describe('material-matched furniture demolition foley', () => {
  const MATERIALS: readonly FurnitureMaterial[] = ['wood', 'metal', 'electronic', 'glass', 'concrete'];

  test.each(MATERIALS)('furniture_break_%s exists with pitchVar >= 0.06 and maxPerFrame <= 3', (material) => {
    const id = `furniture_break_${material}`;
    const def = SOUNDS[id];
    if (!def) throw new Error(`${id} missing`);
    expect(def.pitchVar).toBeGreaterThanOrEqual(0.06);
    expect(def.maxPerFrame ?? 99).toBeLessThanOrEqual(3);
    expect(def.layers.length).toBeGreaterThanOrEqual(2);

    const buf = renderSound(def, 44100, 17);
    expect(buf.length).toBeGreaterThan(1000);
    expect(levels(buf).peak).toBeGreaterThan(0);
  });

  test('routes furniture_break, coverDestroyed, and propBroken events to material-matched cues', () => {
    for (const material of MATERIALS) {
      const expected = `furniture_break_${material}`;

      expect(resolveSoundId(eventKeys({ type: 'furniture_break', material, x: 0, z: 0 }))).toBe(expected);
      expect(resolveSoundId(eventKeys({ type: 'coverDestroyed', material, x: 0, z: 0 }))).toBe(expected);
      expect(resolveSoundId(eventKeys({ type: 'propBroken', material, x: 0, z: 0 }))).toBe(expected);
    }

    expect(furnitureMaterial('display_glass#3')).toBe('glass');
    expect(furnitureMaterial('concrete_barrier#1')).toBe('concrete');
    expect(furnitureMaterial('office_chair#2')).toBe('wood');
    expect(furnitureMaterial('locker#4')).toBe('metal');
    expect(furnitureMaterial('terminal#0')).toBe('electronic');

    expect(resolveSoundId(eventKeys({ type: 'coverDestroyed', kind: 'concrete_barrier#2' }))).toBe(
      'furniture_break_concrete',
    );
    expect(resolveSoundId(eventKeys({ type: 'propBroken', kind: 'display_glass#5' }))).toBe(
      'furniture_break_glass',
    );
  });
});
