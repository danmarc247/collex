import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import {
  EVENT_SOUNDS,
  eventKeys,
  LIGHT_HUMS,
  lightIsHeard,
  SOUNDS,
  UI_SOUNDS,
  zzfxArray,
} from '../../../src/engine/audio/sounds';
import { attenuation, mulberry32, panFor } from '../../../src/engine/audio/spatial';
import { fillNoise, impulseResponse, levels, renderSound } from '../../../src/engine/audio/synth';
import type { Item } from '../../../src/sim/items/types';
import { LIGHT_KINDS, Surface } from '../../../src/sim/level/schema';
import type { SimEvent } from '../../../src/sim/world/events';

const names = (v: string | string[]) => (typeof v === 'string' ? [v] : v);

const item = (over: Partial<Item> = {}): Item =>
  ({
    id: 1,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: 'Rebar Halberd',
    tier: 1,
    level: 1,
    weaponClass: 'halberd',
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    ...over,
  }) as Item;

describe('event sound table', () => {
  test('Every gameplay event has a sound: swing, shot, hit, death, dodge, step, pickup, drop, telegraph, vendor, stim, playerDeath', () => {
    for (const t of [
      'swing',
      'shot',
      'hit',
      'death',
      'dodge',
      'step',
      'pickup',
      'drop',
      'telegraph',
      'vendor',
      'stim',
      'playerDeath',
    ]) {
      expect(EVENT_SOUNDS[t], t).toBeDefined();
    }
  });

  test('every table entry names a defined sound, and UI sounds exist', () => {
    for (const [key, v] of Object.entries(EVENT_SOUNDS))
      for (const n of names(v)) expect(SOUNDS[n], `${key} -> ${n}`).toBeDefined();
    for (const n of Object.values(UI_SOUNDS)) expect(SOUNDS[n], n).toBeDefined();
    expect(SOUNDS.ballast_tink).toBeDefined();
    expect(Object.keys(EVENT_SOUNDS).length).toBeGreaterThanOrEqual(60);
  });

  test('every SimEvent variant resolves to a sound', () => {
    const p = { x: 1, z: 2 };
    const events: SimEvent[] = [
      { type: 'level', scene: 'hub', depth: 0 },
      { type: 'swing', entity: 1, weapon: 'rebar_halberd', angle: 0, arc: 1, range: 2, ...p },
      { type: 'swing', entity: 1, weapon: 'stun_baton', angle: 0, arc: 1, range: 2, ...p },
      { type: 'swing', entity: 1, weapon: 'claws', angle: 0, arc: 1, range: 2, ...p },
      { type: 'shot', entity: 1, weapon: 'pump_shotgun', angle: 0, ...p },
      { type: 'shot', entity: 1, weapon: 'surveyor_rifle', angle: 0, ...p },
      { type: 'telegraph', entity: 2, kind: 'drone', angle: 0, arc: 1, range: 1, steps: 20, ...p },
      { type: 'hit', target: 2, amount: 5, crit: true, player: false, killed: true, ...p },
      { type: 'hit', target: 2, amount: 5, crit: false, player: true, killed: false, ...p },
      { type: 'death', entity: 2, kind: 'enforcer', elite: true, ...p },
      { type: 'playerDeath', ...p },
      { type: 'dodge', angle: 0, ...p },
      ...Object.values(Surface).map((surface) => ({
        type: 'step' as const,
        foot: 'l' as const,
        surface,
        wet: surface === 1,
        ...p,
      })),
      { type: 'splat', radius: 1, paint: 1, angle: 0, streak: 0, ...p },
      { type: 'foam', ...p },
      { type: 'wake', pack: 1, count: 3, ...p },
      ...([0, 1, 2, 3, 4, 5, 6] as const).map((tier) => ({
        type: 'drop' as const,
        entity: 3,
        tier,
        what: 'item' as const,
        ...p,
      })),
      { type: 'drop', entity: 3, tier: 0, what: 'scrip', ...p },
      { type: 'pickup', what: 'item', amount: 1, item: item({ kind: 'prop', weaponClass: null }), ...p },
      { type: 'pickup', what: 'scrip', amount: 5, item: null, ...p },
      { type: 'propBreak', kind: 'barrel_red', ...p },
      { type: 'propBreak', kind: 'camera_post', ...p },
      { type: 'propBreak', kind: 'crate', ...p },
      { type: 'explosion', radius: 3, ...p },
      { type: 'static', radius: 2, ...p },
      { type: 'stim' },
      { type: 'equip', item: item() },
      ...(['buy', 'sell', 'gamble', 'scrap', 'calibrate', 'reroll', 'socket', 'denied'] as const).map(
        (action) => ({
          type: 'vendor' as const,
          station: 'merchant' as const,
          action,
          item: null,
        }),
      ),
      { type: 'compliance', delta: 2, reason: 'kill' },
      { type: 'compliance', delta: -2, reason: 'miss' },
      { type: 'friction', delta: 1, reason: 'camera' },
      { type: 'bark', speaker: 'pa', line: 'Please remain in frame.' },
      { type: 'exitOpen', ...p },
    ];
    for (const e of events) {
      const key = eventKeys(e).find((k) => EVENT_SOUNDS[k]);
      expect(key, JSON.stringify(e)).toBeDefined();
    }
    expect(eventKeys(events[1] as SimEvent)[0]).toBe('swing:halberd');
    expect(eventKeys({ type: 'step', foot: 'l', surface: Surface.GRATE, wet: false, ...p })[0]).toBe(
      'step:grate',
    );
    expect(eventKeys({ type: 'propBreak', kind: 'barrel_red', ...p })[1]).toBe('propBreak:metal');
  });

  test('sound definitions are sane: gains, sends and layer timing', () => {
    for (const [name, d] of Object.entries(SOUNDS)) {
      expect(d.layers.length, name).toBeGreaterThan(0);
      expect(d.gain, name).toBeGreaterThan(0);
      expect(d.gain, name).toBeLessThanOrEqual(1.5);
      expect(d.reverb).toBeLessThanOrEqual(1);
      expect(d.delay).toBeLessThanOrEqual(1);
      for (const l of d.layers) if ('zzfx' in l) expect(zzfxArray(l.zzfx)).toHaveLength(21);
    }
    expect(SOUNDS.hit?.gain).toBe(1);
  });

  test('every light kind has a hum, and misbehaving lights are heard', () => {
    for (const k of LIGHT_KINDS) expect(LIGHT_HUMS[k]).toBeDefined();
    assert(
      !lightIsHeard({ kind: 'sodium', flicker: 'steady' }),
      "should not hold: lightIsHeard({ kind: 'sodium', flicker: 'steady' })",
    );
    assert(
      lightIsHeard({ kind: 'sodium', flicker: 'dying' }),
      'a dying sodium light must be heard as a misbehaving light',
    );
    assert(lightIsHeard({ kind: 'tube', flicker: 'steady' }), 'a steady tube light must still be heard');
  });
});

describe('audio synthesis helpers', () => {
  test('noise and impulse responses are deterministic per seed and bounded', () => {
    const a = fillNoise(new Float32Array(4096), 'pink', 7);
    const b = fillNoise(new Float32Array(4096), 'pink', 7);
    expect(a).toEqual(b);
    expect(levels(a).peak).toBeLessThanOrEqual(0.91);
    const [l, r] = impulseResponse(8000, 1, 0.8, 3);
    expect(l.length).toBe(8000);
    expect(l).not.toEqual(r);
    // The tail decays: the last tenth is far quieter than the first.
    expect(levels(l.subarray(7200)).rms).toBeLessThan(levels(l.subarray(0, 800)).rms * 0.05);
  });

  test('noise-only sounds render peak-normalized without zzfx', () => {
    const def = SOUNDS.splat;
    if (!def) throw new Error('splat missing');
    const s = renderSound(def, 44100, 1);
    expect(s.length).toBeGreaterThan(1000);
    expect(levels(s).peak).toBeCloseTo(1, 1);
    expect(renderSound(def, 44100, 1)).toEqual(s);
  });

  test('spatial helpers: attenuation falls with distance, pan follows the camera', () => {
    expect(attenuation(0)).toBe(1);
    expect(attenuation(10)).toBeLessThan(attenuation(5));
    expect(attenuation(40)).toBe(0);
    // Camera at azimuth 0 looks north (-z): east (+x) is screen right.
    expect(panFor(10, 0, 0)).toBeGreaterThan(0.5);
    expect(panFor(-10, 0, 0)).toBeLessThan(-0.5);
    // Rotated half a turn, east is on the left.
    expect(panFor(10, 0, Math.PI)).toBeLessThan(-0.5);
    const r = mulberry32(1);
    expect(mulberry32(1)()).toBe(r());
  });
});
