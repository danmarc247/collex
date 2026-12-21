/**
 * The Sector III views as the game mounts them: fed by a level from the real deploy path.
 */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createGalleryLevelView } from '../../src/game/view/zones/galleryLevelView';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { walkable } from '../../src/sim/nav';
import type { Sim } from '../../src/sim/sim';
import { step } from '../../src/sim/step';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../src/sim/systems/flow';
import { readGalleryRuntime } from '../../src/sim/zones/galleryRuntime';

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

  test('hub_gallery terminals stand on the hub floor', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 2 });
    const { parent, view } = mounted(sim);
    const terminals: THREE.Object3D[] = [];
    parent.traverse((o) => {
      if (o.name.startsWith('hub_terminal_')) terminals.push(o);
    });
    const roots = terminals.filter((o) => o.type === 'Group');
    expect(roots).toHaveLength(7);
    for (const t of roots) expect(walkable(sim.nav, t.position.x, t.position.z)).toBe(true);
    view.dispose();
    destroySim(sim);
  });

  test('other levels get no gallery view', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' });
    expect(createGalleryLevelView(new THREE.Group(), sim.level)).toBeNull();
    destroySim(sim);
  });
});
