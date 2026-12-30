import { describe, expect, test, vi } from 'vitest';
import type { AudioMix } from '../../../src/engine/audio/api';
import type { LightVoice } from '../../../src/engine/audio/audioGraph';
import { AUDIO_TUNING, chooseRunning, LAYERS, layerGains } from '../../../src/engine/audio/layers';
import { LightVoices } from '../../../src/engine/audio/lightVoices';
import { PLACE_LAYERS } from '../../../src/engine/audio/placeAmbience';
import { HUB_PLACES, PLACE_BEDS } from '../../../src/engine/audio/placeBeds';
import type { LevelLight } from '../../../src/shared/worldVocab';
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

  test('finale Silence gates emitter whine, electrical/run layers and water/rain layers', () => {
    expect(PLACE_LAYERS.some((l) => l.id === 'finale_emitter_whine')).toBe(false);
    expect(LAYERS.some((l) => l.id === 'finale_emitter_whine')).toBe(true);

    const base: AudioMix = {
      zones: { flooded: 1 },
      combat: 0,
      compliance: 1,
      friction: 1,
      menu: false,
    };

    const normal = layerGains(base, 4, 'flooded', 'wet_room_finale');
    expect(normal.finale_emitter_whine).toBe(0);
    expect(normal.indoor_rain).toBeGreaterThan(0);
    expect(normal.empty_chair).toBeGreaterThan(0);

    const emitterOn = layerGains(
      { ...base, finaleSilence: { emitterOn: true, emitterOff: false, waterStill: false } },
      4,
      'flooded',
      'wet_room_finale',
    );
    expect(emitterOn.finale_emitter_whine).toBe(0.85);
    expect(chooseRunning(emitterOn)).toContain('finale_emitter_whine');
    expect(emitterOn.indoor_rain).toBeGreaterThan(0);

    const emitterOff = layerGains(
      { ...base, finaleSilence: { emitterOn: false, emitterOff: true, waterStill: false } },
      4,
      'flooded',
      'wet_room_finale',
    );
    expect(emitterOff.finale_emitter_whine).toBe(0);
    for (const l of LAYERS) {
      if (l.tags.some((t) => t === 'electric' || t === 'light' || t === 'emitter' || t === 'run')) {
        expect(emitterOff[l.id], l.id).toBe(0);
      }
    }
    expect(emitterOff.indoor_rain).toBeGreaterThan(0);
    expect(emitterOff.empty_chair).toBeGreaterThan(0);

    const waterStill = layerGains(
      { ...base, finaleSilence: { emitterOn: false, emitterOff: true, waterStill: true } },
      4,
      'flooded',
      'wet_room_finale',
    );
    expect(waterStill.indoor_rain).toBe(0);
    expect(waterStill.empty_chair).toBe(0);
    for (const l of LAYERS) {
      if (l.tags.some((t) => t === 'rain' || t === 'water' || t === 'weather')) {
        expect(waterStill[l.id], l.id).toBe(0);
      }
    }
  });

  test('LightVoices.update mutes buzz/crackle and suppresses ballast tinks when muted', () => {
    const param = () => ({
      setTargetAtTime: vi.fn(),
      setValueAtTime: vi.fn(),
    });
    const voice = {
      osc1: { type: 'sine', frequency: param() },
      osc2: { frequency: param() },
      osc2Gain: { gain: param() },
      filter: { type: 'lowpass', frequency: param(), Q: param() },
      buzz: { gain: param() },
      crackle: { gain: param() },
      pan: { pan: param() },
      light: -1,
      prev: 1,
    } as unknown as LightVoice;
    const tink = vi.fn(() => true);
    const lights = new LightVoices({ currentTime: 1 } as BaseAudioContext, [voice], tink);
    const dyingLight: LevelLight = {
      kind: 'tube',
      x: 1,
      y: 2,
      z: 0,
      color: 0xffffff,
      intensity: 1,
      radius: 8,
      flicker: 'dying',
      rot: 0,
    };
    lights.setScene([dyingLight]);

    lights.update({ x: 0, z: 0, azimuth: 0, tick: 1 }, 1, 1, false);
    expect(voice.buzz.gain.setTargetAtTime).toHaveBeenCalled();

    vi.mocked(voice.buzz.gain.setTargetAtTime).mockClear();
    vi.mocked(voice.crackle.gain.setTargetAtTime).mockClear();
    tink.mockClear();

    for (let tick = 2; tick <= 60; tick++) {
      lights.update({ x: 0, z: 0, azimuth: 0, tick }, 1 / 60, 1 + tick / 60, true);
    }
    expect(tink).not.toHaveBeenCalled();
    expect(vi.mocked(voice.buzz.gain.setTargetAtTime).mock.calls.every(([v]) => v === 0)).toBe(true);
    expect(vi.mocked(voice.crackle.gain.setTargetAtTime).mock.calls.every(([v]) => v === 0)).toBe(true);

    vi.mocked(voice.buzz.gain.setTargetAtTime).mockClear();
    lights.update({ x: 0, z: 0, azimuth: 0, tick: 61 }, 1 / 60, 2.05, false);
    expect(vi.mocked(voice.buzz.gain.setTargetAtTime).mock.calls.some(([v]) => v > 0)).toBe(true);
  });
});
