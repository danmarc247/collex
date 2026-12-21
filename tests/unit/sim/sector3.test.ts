import { describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { readSector3ZoneRuntime, sector3Adapter } from '../../../src/sim/content/adapters/sector3Adapter';
import { createSim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { createPolarizedPrismState, stepLaserPrismSystem } from '../../../src/sim/systems/laserPrism';
import {
  createHubGalleryState,
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_TERMINALS,
} from '../../../src/sim/zones/hubGallery';
import {
  activateTriptychMonolith,
  createTriptychMonolithState,
  isTriptychPathBlocked,
} from '../../../src/sim/zones/opticZones';

describe('Sector III live adapter integration (hub_gallery, triptych_monolith, polarized_prism)', () => {
  test('hub_gallery initializes safe-zone terminals and portals and steps via sector3Adapter', () => {
    const sim = createSim({ seed: 77, scene: 'hub' });
    sim.level = { ...sim.level, tilesetId: 'hub_gallery', seed: 77 };

    sector3Adapter.onStep?.(sim);
    const rt = readSector3ZoneRuntime(sim);
    expect(rt?.activeZoneId).toBe('hub_gallery');
    expect(rt?.hubGallery).not.toBeNull();
    expect(rt?.hubGallery?.tick).toBe(1);
    expect(HUB_GALLERY_TERMINALS.length).toBeGreaterThanOrEqual(7);
    expect(HUB_GALLERY_PORTAL_ANCHORS.map((p) => p.targetZoneId)).toEqual([
      'bloom_gallery',
      'triptych_monolith',
      'polarized_prism',
    ]);

    const standalone = createHubGalleryState(77);
    expect(standalone.zoneId).toBe('hub_gallery');
  });

  test('triptych_monolith light-wall opens deterministically after ordered 3-monolith alignment', () => {
    const sim = createSim({ seed: 91, scene: 'tenement' });
    sim.level = { ...sim.level, tilesetId: 'triptych_monolith', seed: 91 };

    sector3Adapter.onStep?.(sim);
    const rt = readSector3ZoneRuntime(sim);
    expect(rt?.activeZoneId).toBe('triptych_monolith');
    expect(rt?.triptych).not.toBeNull();

    let state = createTriptychMonolithState(91, { syncDurationTicks: 0 });
    expect(isTriptychPathBlocked(state)).toBe(true);

    for (const id of state.requiredSequence) {
      state = activateTriptychMonolith(state, id).state;
    }
    expect(isTriptychPathBlocked(state)).toBe(false);
    expect(state.gate.status).toBe('open');
  });

  test('polarized_prism advances rotating prisms and raycast beams deterministically through sim step', () => {
    const simA = createSim({ seed: 108, scene: 'tenement' });
    const simB = createSim({ seed: 108, scene: 'tenement' });
    simA.level = { ...simA.level, tilesetId: 'polarized_prism', seed: 108 };
    simB.level = { ...simB.level, tilesetId: 'polarized_prism', seed: 108 };

    for (let i = 0; i < 10; i++) {
      step(simA, noActions());
      step(simB, noActions());
    }

    const rtA = readSector3ZoneRuntime(simA);
    const rtB = readSector3ZoneRuntime(simB);
    expect(rtA?.activeZoneId).toBe('polarized_prism');
    expect(rtA?.laserPrism?.tick).toBe(10);
    expect(rtA?.laserPrism?.beams.length).toBeGreaterThan(0);
    expect(rtA?.laserPrism).toEqual(rtB?.laserPrism);

    // Direct hazard check matches fixed-step laser prism system
    const standalone = stepLaserPrismSystem(createPolarizedPrismState(108), [], 10);
    expect(standalone.state.tick).toBe(10);
    expect(standalone.state.beams.length).toBeGreaterThan(0);
  });
});
