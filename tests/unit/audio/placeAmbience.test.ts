import { describe, expect, test } from 'vitest';
import type { AudioMix } from '../../../src/engine/audio/api';
import { AUDIO_TUNING, chooseRunning, LAYERS, layerGains } from '../../../src/engine/audio/layers';
import { HUB_PLACES, PLACE_BEDS, PLACE_LAYERS } from '../../../src/engine/audio/placeAmbience';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { ZONES } from '../../../src/sim/level/schema';

const SECTOR1 = ['projection_sanctuary', 'corroded_noir', 'subdeck_media', 'cyanotype_vault'];
const mix = (zone: string): AudioMix => ({
  zones: { [zone]: 1 },
  combat: 0,
  compliance: 0,
  friction: 0,
  menu: false,
});
const places = Object.keys(PLACE_BEDS);

describe('ambience of single places', () => {
  test('every place has a bed and exactly two signature layers, shared with no other place', () => {
    for (const place of places) {
      expect(PLACE_LAYERS.filter((l) => l.places?.[place]).length, place).toBe(2);
    }
    for (const l of PLACE_LAYERS) {
      expect(Object.keys(l.places ?? {}), l.id).toHaveLength(1);
      expect(places).toContain(Object.keys(l.places ?? {})[0]);
      for (const g of Object.values(l.places ?? {})) {
        expect(g).toBeGreaterThan(0);
        expect(g).toBeLessThanOrEqual(1);
      }
    }
    for (const hub of Object.values(HUB_PLACES)) expect(places).toContain(hub);
  });

  test('every zone of Sectors II to V is covered', () => {
    const missing = Object.keys(TILESET_ECOLOGIES).filter(
      (id) => !SECTOR1.includes(id) && !places.includes(id),
    );
    expect(missing).toEqual([]);
  });

  test('without a place, and in Sector I, the mix is what it was', () => {
    const plain = layerGains(mix('street'), 1);
    for (const l of PLACE_LAYERS) expect(plain[l.id]).toBe(0);
    expect(layerGains(mix('street'), 1, 'street', 'corroded_noir')).toEqual(plain);
  });

  test('signature layers always get a voice, in every room type', () => {
    for (const place of places) {
      for (const zone of ZONES) {
        const running = chooseRunning(layerGains(mix(zone), 1, 'street', place));
        expect(running.length).toBeLessThanOrEqual(AUDIO_TUNING.maxLayers);
        for (const l of PLACE_LAYERS.filter((p) => p.places?.[place])) {
          expect(running, `${place} in ${zone}`).toContain(l.id);
        }
      }
    }
  });

  test('it does not rain in the White Void, and layers that react to the run stay', () => {
    const combat = { ...mix('street'), combat: 1 };
    const plain = layerGains(combat, 3);
    const gains = layerGains(combat, 3, 'street', 'white_void');
    for (const l of LAYERS) {
      if (l.reactsTo !== undefined) expect(gains[l.id]).toBe(plain[l.id]);
      else if (l.tags.includes('rain')) expect(gains[l.id]).toBe(0);
    }
  });

  test('every tag a bed removes exists', () => {
    const tags = new Set(LAYERS.flatMap((l) => l.tags));
    for (const [place, bed] of Object.entries(PLACE_BEDS)) {
      for (const t of bed.without) expect(tags.has(t), `${place}: ${t}`).toBe(true);
    }
  });
});
