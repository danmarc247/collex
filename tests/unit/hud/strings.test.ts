import { describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import {
  fmtDelta,
  fmtNum,
  labelsFor,
  pct,
  placeName,
  STAGE_MARKS,
  STR,
  stationName,
} from '../../../src/game/hud/strings';

describe('labelsFor', () => {
  test('straight labels below 0.35', () => {
    for (const d of [0, 0.1, 0.34]) {
      const l = labelsFor(d);
      expect([l.health, l.energy, l.compliance, l.friction]).toEqual([
        'INTEGRITY',
        'STAMINA',
        'RATING',
        'ENTROPY',
      ]);
      expect(l.dots).toBe('shapes');
      expect(l.floatPrefix).toBe('');
    }
  });
  test('some labels shift from 0.35', () => {
    expect(labelsFor(0.35).energy).toBe('STAMINA');
    expect(labelsFor(0.5).health).toBe('INTEGRITY');
    expect(labelsFor(0.7).health).not.toBe('INTEGRITY');
  });
  test('drifts above 0.8 exactly', () => {
    const l = labelsFor(0.81);
    expect(l.health).toBe('CHASSIS COHERENCE');
    expect(l.energy).toBe('NEURAL LOAD');
    expect(l.dots).toBe('marks');
    expect(l.floatPrefix).toBe('Δ ');
    expect(labelsFor(0.8).health).not.toBe('CHASSIS COHERENCE');
  });
  test('clamps and survives bad numbers', () => {
    expect(labelsFor(5).health).toBe('CHASSIS COHERENCE');
    expect(labelsFor(-3).health).toBe('INTEGRITY');
    expect(labelsFor(Number.NaN).health).toBe('INTEGRITY');
  });
  test('telemetry marks exist for every dot kind', () => {
    expect(STAGE_MARKS.enemy).toBe('[TGT]');
    expect(STAGE_MARKS.elite).toBe('[PRIME]');
    expect(STAGE_MARKS.station).toBe('[NODE]');
  });
});

describe('number helpers', () => {
  test('pct clamps and rounds', () => {
    expect(pct(40, 100)).toBe(40);
    expect(pct(-5, 100)).toBe(0);
    expect(pct(500, 100)).toBe(100);
    expect(pct(1, 0)).toBe(0);
  });
  test('fmtDelta always carries a sign', () => {
    expect(fmtDelta(3)).toBe('+3');
    expect(fmtDelta(-2.54)).toBe('-2.5');
    expect(fmtDelta(0)).toBe('±0');
  });
  test('fmtNum', () => {
    expect(fmtNum(4)).toBe('4');
    expect(fmtNum(4.26)).toBe('4.3');
  });
  test('strings: four text sizes, three volumes, no music slider', () => {
    expect(STR.settings.sizes.map((s) => s[0])).toEqual(['0.85', '1', '1.15', '1.3']);
    expect(JSON.stringify(STR.settings)).not.toMatch(/music/i);
    expect(STR.settings.enemyNameplates).toBe('ENEMY NAMEPLATES (LEVEL & BARS)');
    expect(DEFAULT_SETTINGS.enemyNameplates).toBe(true);
  });
});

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

describe('placeName', () => {
  test('maps hub depths 0..4 to all 5 canonical Outpost labels', () => {
    expect(placeName('hub', 0)).toBe('OUTPOST-04 // PROJECTION SANCTUARY');
    expect(placeName('hub', 1)).toBe('OUTPOST II // SODIUM SANCTUARY');
    expect(placeName('hub', 2)).toBe('OUTPOST III // OPTIC SANCTUARY');
    expect(placeName('hub', 3)).toBe('OUTPOST IV // BLEACHED SANCTUARY');
    expect(placeName('hub', 4)).toBe('OUTPOST V // COLLAPSE SANCTUARY');
  });

  test('names a Sector III gallery zone instead of the foundry scene it runs in', () => {
    expect(placeName('foundry', 1, 'bloom_gallery')).toBe('BLOOM GALLERY');
    expect(placeName('foundry', 1, 'triptych_monolith')).toBe('TRIPTYCH MONOLITH');
    expect(placeName('foundry', 1, 'polarized_prism')).toBe('POLARIZED PRISM');
    expect(placeName('foundry', 1, 'foundry')).toBe('FOUNDRY VAULTS');
    expect(placeName('foundry', 1)).toBe('FOUNDRY VAULTS');
  });
});
