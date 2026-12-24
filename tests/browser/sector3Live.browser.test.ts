/**
 * The Sector III views as the game mounts them: fed by a level from the real deploy path.
 */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createGalleryLevelView } from '../../src/game/view/zones/galleryLevelView';
import { hexToWorld } from '../../src/sim/core';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { HUB_GALLERY_TERMINALS } from '../../src/sim/systems';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../src/sim/systems/flow';
import { readGalleryRuntime } from '../../src/sim/systems/zones/galleryRuntime';
import { noActions } from '../../src/sim/world/actions';
import { walkable } from '../../src/sim/world/nav';
import type { Sim } from '../../src/sim/world/sim';

const ZONES = ['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const;

function mounted(sim: Sim) {
  const parent = new THREE.Group();
  const view = createGalleryLevelView(parent, sim.level);
  if (!view) throw new Error('no gallery view for this level');
  step(sim, noActions());
  view.update(sim, 1);
  return { parent, view };
}

describe('Sector III level views', () => {
  test.each(ZONES)('%s mounts its zone group and disposes', (zone) => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    authorizeSector3Outpost3(sim);
    expect(deploySector3Zone(sim, zone, { ignoreZoneLocks: true }).ok).toBe(true);
    const { parent, view } = mounted(sim);

    const groupName = `${zone}_group`;
    expect(parent.getObjectByName(groupName)?.visible).toBe(true);
    if (zone === 'polarized_prism') {
      const beams = parent.getObjectByName('polarized_prism_laser_beams') as THREE.InstancedMesh;
      expect(beams.count).toBe(readGalleryRuntime(sim)?.laserPrism?.beams.length);
      expect(beams.count).toBeGreaterThan(0);
    }

    view.dispose();
    expect(parent.children).toHaveLength(0);
    destroySim(sim);
  });

  test('hub_gallery terminals stand on the hub floor, and only the one without a station model is drawn here', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 2 });
    const { parent, view } = mounted(sim);
    expect(HUB_GALLERY_TERMINALS).toHaveLength(7);
    for (const { id, cell } of HUB_GALLERY_TERMINALS) {
      const at = hexToWorld(cell[0], cell[1]);
      expect(walkable(sim.nav, at.x, at.z), id).toBe(true);
    }
    const drawn: string[] = [];
    parent.traverse((o) => {
      if (o.type === 'Group' && o.name.startsWith('hub_terminal_')) drawn.push(o.name);
    });
    const gate = HUB_GALLERY_TERMINALS.filter((t) => t.stationKind === 'gate');
    expect(drawn).toEqual(gate.map((t) => `hub_terminal_${t.id}`));
    expect(drawn).toHaveLength(1);
    view.dispose();
    destroySim(sim);
  });

  test('other levels get no gallery view', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' });
    expect(createGalleryLevelView(new THREE.Group(), sim.level)).toBeNull();
    destroySim(sim);
  });
});
