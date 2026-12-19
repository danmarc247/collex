import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import type { AudioMix } from '../../../src/engine/audio/api';
import {
  AUDIO_TUNING,
  blendCharacter,
  chooseRunning,
  LAYERS,
  layerGains,
  ZONE_CHARACTER,
  zoneWeights,
} from '../../../src/engine/audio/layers';
import { ZONES } from '../../../src/sim/level/schema';

const mix = (zones: AudioMix['zones'], extra: Partial<AudioMix> = {}): AudioMix => ({
  zones,
  combat: 0,
  compliance: 0,
  friction: 0,
  menu: false,
  ...extra,
});

describe('audio layer table', () => {
  test('No music: no layer is tagged music and no recipe is a note sequence', () => {
    const allowed = new Set(['noiseBed', 'drone', 'fm', 'grains']);
    for (const l of LAYERS) {
      expect(l.tags).not.toContain('music');
      assert(
        !l.tags.some((t) => /music|melody|chord|beat|rhythm|song/.test(t)),
        'should not hold: l.tags.some((t) => /music|melody|chord|beat|rhythm|song/.test(t))',
      );
      assert(allowed.has(l.recipe.kind), 'every layer must use one of the allowed non-musical sound kinds');
      expect(JSON.stringify(l.recipe)).not.toMatch(/notes|sequence|transport|bpm|tempo|chord/i);
    }
  });

  test('Layer count: at least 24 layers (30 planned) and every zone has at least 6 (8 planned)', () => {
    expect(LAYERS.length).toBeGreaterThanOrEqual(30);
    for (const z of ZONES) {
      const n = LAYERS.filter((l) => (l.zones[z] ?? 0) > 0).length;
      expect(n, z).toBeGreaterThanOrEqual(8);
      // Also without the run-state layers, every zone stands on its own.
      const own = LAYERS.filter((l) => (l.zones[z] ?? 0) > 0 && l.reactsTo === undefined).length;
      expect(own, z).toBeGreaterThanOrEqual(8);
    }
  });

  test('layer ids are unique and values are in range', () => {
    const ids = new Set(LAYERS.map((l) => l.id));
    expect(ids.size).toBe(LAYERS.length);
    for (const l of LAYERS) {
      for (const g of Object.values(l.zones)) expect(g).toBeGreaterThanOrEqual(0);
      for (const g of Object.values(l.zones)) expect(g).toBeLessThanOrEqual(1);
      expect(l.reverb).toBeGreaterThanOrEqual(0);
      expect(l.reverb).toBeLessThanOrEqual(1);
      expect(l.delay).toBeGreaterThanOrEqual(0);
      expect(l.delay).toBeLessThanOrEqual(1);
      if (l.positional) expect(l.bearing).toBeTypeOf('number');
    }
  });

  test('Zone change moves the mix: layerGains differs between street and breakroom', () => {
    const street = layerGains(mix({ street: 1 }), 0);
    const breakroom = layerGains(mix({ breakroom: 1 }), 0);
    const loud = (g: Record<string, number>) => new Set(chooseRunning(g));
    const a = loud(street);
    const b = loud(breakroom);
    expect([...a].sort()).not.toEqual([...b].sort());
    assert(a.has('rain_asphalt'), 'the street zone must include the asphalt rain layer');
    assert(!b.has('rain_asphalt'), "should not hold: b.has('rain_asphalt')");
    assert(b.has('vending_compressor'), 'the breakroom zone must include the vending compressor layer');
    assert(!a.has('vending_compressor'), "should not hold: a.has('vending_compressor')");
  });

  test('reactive layers follow combat, compliance, friction and depth', () => {
    const calm = layerGains(mix({ vault: 1 }), 0);
    const hot = layerGains(mix({ vault: 1 }, { combat: 1, compliance: 1, friction: 1 }), 20);
    expect(calm.combat_pressure).toBe(0);
    expect(hot.combat_pressure).toBeGreaterThan(0.3);
    expect(calm.shimmer_air).toBe(0);
    expect(hot.shimmer_air).toBeGreaterThan(0);
    expect(calm.tape_hiss).toBe(0);
    expect(hot.tape_hiss).toBeGreaterThan(0);
    expect(hot.sub_rumble ?? 0).toBeGreaterThan(calm.sub_rumble ?? 0);
  });

  test('layerGains is pure and bounded for any mix', () => {
    const zoneArb = fc.dictionary(fc.constantFrom(...ZONES), fc.double({ min: 0, max: 3, noNaN: true }));
    fc.assert(
      fc.property(
        zoneArb,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 200 }),
        (zones, combat, friction, depth) => {
          const m = mix(zones, { combat, friction });
          const a = layerGains(m, depth);
          expect(a).toEqual(layerGains(m, depth));
          for (const v of Object.values(a)) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
          }
          expect(chooseRunning(a).length).toBeLessThanOrEqual(AUDIO_TUNING.maxLayers);
        },
      ),
      { numRuns: 200 },
    );
  });

  test('empty zones fall back to the given zone; weights over 1 are normalized', () => {
    expect(zoneWeights(mix({}), 'breakroom').breakroom).toBe(1);
    const w = zoneWeights(mix({ street: 2, alley: 2 }));
    expect(w.street).toBeCloseTo(0.5);
    expect(w.alley).toBeCloseTo(0.5);
  });

  test('zone reverb character: breakroom is a small room, street and shaft are long halls', () => {
    const room = blendCharacter(zoneWeights(mix({ breakroom: 1 })));
    const street = blendCharacter(zoneWeights(mix({ street: 1 })));
    expect(room.room).toBeGreaterThan(room.hall);
    expect(street.hall).toBeGreaterThan(street.room);
    expect(ZONE_CHARACTER.shaft.metal).toBeGreaterThan(ZONE_CHARACTER.street.metal);
    expect(ZONE_CHARACTER.flooded.delay).toBeGreaterThan(ZONE_CHARACTER.breakroom.delay);
  });
});
