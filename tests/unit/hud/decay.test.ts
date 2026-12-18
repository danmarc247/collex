import { describe, expect, test } from 'vitest';
import { clampDecay, DECAY, decayLevel, flickers } from '../../../src/game/hud/decay';
import { labelsFor, STAGE_MARKS } from '../../../src/game/hud/strings';

describe('interface decay steps', () => {
  test('Levels follow the thresholds of the one tuning object', () => {
    expect(decayLevel(0)).toBe(0);
    expect(decayLevel(DECAY.slip - 0.001)).toBe(0);
    expect(decayLevel(DECAY.slip)).toBe(1);
    expect(decayLevel(DECAY.deep - 0.001)).toBe(1);
    expect(decayLevel(DECAY.deep)).toBe(2);
    expect(decayLevel(DECAY.leak)).toBe(2);
    expect(decayLevel(DECAY.leak + 0.001)).toBe(3);
    expect(decayLevel(1)).toBe(3);
  });

  test('Bad numbers are clamped', () => {
    expect(clampDecay(Number.NaN)).toBe(0);
    expect(clampDecay(-1)).toBe(0);
    expect(clampDecay(7)).toBe(1);
    expect(decayLevel(Number.NaN)).toBe(0);
    expect(decayLevel(Number.POSITIVE_INFINITY)).toBe(3);
  });

  test('Bar labels change in steps and stay readable', () => {
    const at = (d: number) => labelsFor(d);
    expect(at(0).health).toBe('INTEGRITY');
    expect(at(0).energy).toBe('STAMINA');
    expect(at(0.4).energy).toBe('CAFFEINE');
    expect(at(0.65).health).toBe('RETENTION');
    expect(at(0.9).health).toBe('AUDIENCE RETENTION');
    expect(at(0.9).energy).toBe('CAFFEINE / ADRENALINE');
    for (const d of [0, 0.2, 0.4, 0.65, 0.9, 1]) {
      const l = labelsFor(d);
      for (const t of [l.health, l.energy, l.compliance, l.friction]) {
        expect(t).toMatch(/^[A-Z][A-Z /]+$/);
        expect(t.length).toBeLessThanOrEqual(22);
      }
    }
  });

  test('Damage numbers carry a Compliance Delta suffix: by step', () => {
    expect(labelsFor(0.1).floatSuffix).toBe('');
    expect(labelsFor(0.4).floatSuffix).toBe('');
    expect(labelsFor(0.65).floatSuffix).toBe(' Δ');
    expect(labelsFor(0.95).floatSuffix).toBe(' ΔC');
  });

  test('Minimap enemy dots become stage marks only at the top step', () => {
    expect(labelsFor(0.7).dots).toBe('shapes');
    expect(labelsFor(0.85).dots).toBe('marks');
    expect(STAGE_MARKS.enemy).toBe('[X]');
  });

  test('Flicker starts at the drift step and reduced motion disables it', () => {
    expect(flickers(0.1, false)).toBe(false);
    expect(flickers(0.4, false)).toBe(false);
    expect(flickers(0.65, false)).toBe(true);
    expect(flickers(0.95, false)).toBe(true);
    expect(flickers(0.95, true)).toBe(false);
    expect(DECAY.flickerCycleSeconds[3]).toBeLessThan(DECAY.flickerCycleSeconds[2]);
  });
});
