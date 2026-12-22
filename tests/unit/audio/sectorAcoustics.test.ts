import { expect, test } from 'vitest';
import { profiles, respond } from '../../../src/engine/audio/sectorAcoustics';
import { levels } from '../../../src/engine/audio/synth';
import { SECTORS } from '../../../src/game/view/level/tilesets';

const places = SECTORS.flatMap((s) => [s.hub, ...s.zones, ...(s.finale ? [s.finale] : [])]);
const dry = Float32Array.of(1, -0.4, 0.15);
test.each(['step_grate', 'dodge', 'swing_baton', 'shot_rifle', 'hit', 'pickup_item', 'exitOpen'])(
  '%s has a bounded, distinct response in every place',
  (name) => {
    expect(places).toHaveLength(21);
    expect(Object.keys(profiles).sort()).toEqual([...places].sort());
    const signatures = new Set<string>();
    for (const place of places) {
      const out = respond(dry, 24000, name, place);
      expect(out[0]).toBe(1);
      expect(levels(out).peak).toBeLessThanOrEqual(1);
      expect(out.length).toBeLessThan(24000);
      expect(levels(out.subarray(3)).rms).toBeGreaterThan(0.001);
      signatures.add(Buffer.from(out.buffer).toString('base64'));
    }
    expect(signatures.size).toBe(21);
  },
);
test('preserves danger cues, menus and unknown places', () => {
  for (const cue of ['ui_click', 'telegraph', 'telegraph_runner', 'hit_player', 'bossArrivalKlaxon'])
    expect(respond(dry, 44100, cue, 'hub_gallery')).toBe(dry);
  expect(respond(dry, 44100, 'hit', 'unknown')).toBe(dry);
});

test('glass rings through the gap where the ice has fallen silent', () => {
  const window = (place: string) => levels(respond(dry, 24000, 'exitOpen', place).subarray(4800, 7200)).rms;
  expect(window('polarized_prism')).toBeGreaterThan(0.025);
  expect(window('frost_monolith')).toBeLessThan(0.005);
});
test('a late signal fragment depends on the attack, while an acoustic reflection is synthesized', () => {
  const difference = (place: string) => {
    const a = respond(new Float32Array(4000).fill(0.5), 24000, 'exitOpen', place);
    const b = respond(new Float32Array(4000).fill(-0.5), 24000, 'exitOpen', place);
    return levels(a.subarray(6400).map((v, i) => v - (b[i + 6400] ?? 0))).rms;
  };
  expect(difference('synaptic_cortex')).toBeGreaterThan(0.02);
  expect(difference('wet_room_finale')).toBe(0);
});
