import { expect, test } from 'vitest';
import { describeTemplates, describeTooEarly, playTemplate, zoneFor } from './playTemplate';

// Scenario: A template finishes its Zone
describeTemplates('optic_marksman', [1, 30]);
describeTooEarly('optic_marksman', [1, 5, 10]);

test('every template level has its Zone', () => {
  expect(([1, 5, 10, 15, 20, 27, 30] as const).map(zoneFor)).toEqual([
    'corroded_noir',
    'cyanotype_vault',
    'ferrofluid_forge',
    'triptych_monolith',
    'white_void',
    'synaptic_cortex',
    'wet_room_finale',
  ]);
});

test('the same template and seed play the same way twice', () => {
  const first = playTemplate('optic_marksman', 30, 7);
  expect(playTemplate('optic_marksman', 30, 7)).toEqual(first);
}, 60_000);
