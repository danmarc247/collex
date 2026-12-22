/** What the title's deploy button and the dev jump start, over the whole campaign. */
import { describe, expect, test } from 'vitest';
import { deployZoneById, jumpToZone, nextDeployment, zoneLabel } from '../../../src/game/deployZone';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/content';
import { placeName } from '../../../src/sim/level';
import { gateZones } from '../../../src/sim/systems/gateZones';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { makeSim, runState } from '../sim/helpers';

describe.each(ROUTE)('deploy from the title in $name', (stop) => {
  test.each([0, 1, 2, 3])('with %i Zones clear it starts the next one, else the last', (cleared) => {
    const sim = makeSim({ scene: 'hub', save: saveAt(stop.depth, { cleared }) });
    const zone = stop.zones[Math.min(cleared, 2) as 0 | 1 | 2];
    const next = nextDeployment(sim, stop.depth);
    expect(next.label).toBe(zoneLabel(zone.id));
    expect(next.label).not.toContain('_');
    next.deploy();
    expect(sim.level.tilesetId).toBe(zone.id);
  });
});

test.each(ROUTE.slice(1).map((s) => [s.name, s] as const))(
  'the gate of %s lists its own Zones with levels, floors and locks',
  (_name, stop) => {
    const sim = makeSim({ scene: 'hub', save: saveAt(stop.depth, { cleared: 1 }) });
    expect(gateZones(sim, stop.depth)).toMatchObject(
      stop.zones.map((z, i) => ({
        id: z.id,
        floors: z.floors,
        level: z.level,
        status: i === 0 ? 'cleared' : 'uncleared',
        unlocked: i < 2,
        nextFloor: 1,
      })),
    );
  },
);

test('a label keeps the spelling of the gate panel', () => {
  ensureBuiltInSectorsRegistered();
  expect(zoneLabel('subdeck_media')).toBe('SECTOR I // SUB-DECK MEDIA');
  expect(zoneLabel('white_void')).toBe('SECTOR IV // WHITE VOID');
});

test('a locked Zone does not start', () => {
  const sim = makeSim({ scene: 'hub', save: saveAt(3) });
  expect(deployZoneById(sim, 'frost_monolith')).toBe(false);
  expect(runState(sim).scene).toBe('hub');
});

describe('the dev jump', () => {
  test.each(ROUTE.slice(2).flatMap((s) => s.zones.map((z) => z.id)))('%s, past every lock', (id) => {
    const sim = makeSim({ scene: 'hub' });
    expect(jumpToZone(sim, id)).toBe(true);
    expect(sim.level.tilesetId).toBe(id);
    expect(placeName('foundry', 1, id)).toBe(id.replaceAll('_', ' ').toUpperCase());
  });

  test('starts the tutorial, unfinished', () => {
    const sim = makeSim({ scene: 'hub' });
    expect(jumpToZone(sim, 'zone0_prologue')).toBe(true);
    expect(sim.level.zoneId).toBe('zone0_prologue');
    expect(sim.prologue).toMatchObject({ step: 'move', prologueCompleted: false });
  });

  test('leaves every other id alone', () => {
    const sim = makeSim({ scene: 'hub' });
    for (const id of [null, undefined, '', 'corroded_noir', 'amber_dew'])
      expect(jumpToZone(sim, id)).toBe(false);
    expect(runState(sim).scene).toBe('hub');
  });
});
