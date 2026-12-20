import { describe, expect, test } from 'vitest';
import { EVENT_SOUNDS, eventKeys, propMaterial, SOUNDS } from '../../../src/engine/audio/sounds';
import { FEEDBACK, feedbackFor } from '../../../src/game/feedback';

const EXPECTED_PROP_MATERIALS: ReadonlyArray<
  readonly [kind: string, material: 'wood' | 'metal' | 'electronic', sound: string]
> = [
  ['crate', 'wood', 'propBreak_wood'],
  ['table', 'wood', 'propBreak_wood'],
  ['chair', 'wood', 'propBreak_wood'],
  ['office_chair', 'wood', 'propBreak_wood'],
  ['plywood_flat', 'wood', 'propBreak_wood'],
  ['locker', 'metal', 'propBreak_barrel'],
  ['cart', 'metal', 'propBreak_barrel'],
  ['cable_spool', 'metal', 'propBreak_barrel'],
  ['barrel_red', 'metal', 'propBreak_barrel'],
  ['telescreen', 'electronic', 'propBreak_electronic'],
  ['terminal', 'electronic', 'propBreak_electronic'],
  ['floodlight_stand', 'electronic', 'propBreak_electronic'],
  ['camera_post', 'electronic', 'propBreak_electronic'],
];

describe('smashable interior prop foley mapping', () => {
  test.each(EXPECTED_PROP_MATERIALS)(
    'maps %s (with and without #index) to %s (%s)',
    (kind, expectedMaterial, expectedSound) => {
      expect(propMaterial(kind)).toBe(expectedMaterial);
      expect(propMaterial(`${kind}#17`)).toBe(expectedMaterial);

      const keys = eventKeys({ type: 'propBreak', kind: `${kind}#17`, x: 2, z: 3 });
      expect(keys[1]).toBe(`propBreak:${expectedMaterial}`);
      const matchedKey = keys.find((k) => EVENT_SOUNDS[k] !== undefined);
      expect(matchedKey).toBe(`propBreak:${expectedMaterial}`);
      const soundName = matchedKey ? EVENT_SOUNDS[matchedKey] : undefined;
      expect(soundName).toBe(expectedSound);
      expect(typeof soundName === 'string' ? SOUNDS[soundName] : undefined).toBeDefined();
    },
  );

  test('covers all 13 smashable interior prop kinds', () => {
    expect(EXPECTED_PROP_MATERIALS).toHaveLength(13);
    expect(new Set(EXPECTED_PROP_MATERIALS.map(([kind]) => kind)).size).toBe(13);
  });

  test('allows 4 simultaneous propBreak plays per frame for wood and metal/barrel', () => {
    expect(SOUNDS.propBreak_wood?.maxPerFrame).toBe(4);
    expect(SOUNDS.propBreak_barrel?.maxPerFrame).toBe(4);
    expect(SOUNDS.propBreak_electronic).toBeDefined();
  });
});

describe('propBreak combat feel tuning', () => {
  test('FEEDBACK.propBreak uses 1-step micro-hitstop and 0.14 camera shake', () => {
    expect(FEEDBACK.propBreak.hitStop).toBe(1);
    expect(FEEDBACK.propBreak.shake).toBe(0.14);
    expect(FEEDBACK.propBreak.flash).toBe(0);
  });

  test('feedbackFor applies 1-step hitstop and 0.14 shake, zeroing shake under reducedMotion', () => {
    const event = { type: 'propBreak' as const, kind: 'crate#0', x: 1, z: 1 };

    const normal = feedbackFor([event], false);
    expect(normal.hitStop).toBe(1);
    expect(normal.shake).toBe(0.14);
    expect(normal.flash.amount).toBe(0);

    const reduced = feedbackFor([event], true);
    expect(reduced.hitStop).toBe(1);
    expect(reduced.shake).toBe(0);
    expect(reduced.flash.amount).toBe(0);
  });
});
