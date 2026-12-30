import { describe, expect, test } from 'vitest';
import { busFor, staysDry } from '../../../src/engine/audio/effects/state';
import { EVENT_SOUNDS } from '../../../src/engine/audio/sounds';

// Scenario: Warnings and voices
describe('warnings and the effects', () => {
  const warnings = Object.entries(EVENT_SOUNDS)
    .filter(([event]) => /warn|telegraph|overheat/.test(event))
    .flatMap(([event, names]) => [names].flat().map((name) => [event, name] as const));

  test('every warning of the game takes the clean way and sends nothing to reverb or delay', () => {
    expect(warnings.length).toBeGreaterThan(20);
    for (const [event, name] of warnings) {
      expect(busFor(name, true, true, 'full'), event).toBe('clean');
      expect(staysDry(name), event).toBe(true);
    }
  });

  test('a sound of the world keeps its room, the interface does not', () => {
    expect(staysDry('explosion')).toBe(false);
    expect(staysDry('ui_click', true)).toBe(true);
  });
});
