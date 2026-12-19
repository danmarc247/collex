import { describe, expect, test } from 'vitest';
import { STR, stationName } from '../../src/game/hud/strings';

describe('interact prompt station names', () => {
  test('come from the panel titles, in the sci-fi names', () => {
    expect(stationName('merchant')).toBe('QUARTERMASTER-09');
    expect(stationName('gaffer')).toBe('OPTICS LAB');
    expect(stationName('supervisor')).toBe('TELEMETRY ARCHIVE');
    expect(stationName('exit')).toBe('');
  });

  test('each name is the first part of its panel title', () => {
    for (const [kind, title] of Object.entries(STR.stationTitles)) {
      expect(title.startsWith(stationName(kind as keyof typeof STR.stationTitles))).toBe(true);
    }
  });
});
