import type * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/sim';
import {
  createProvingBay,
  type ProvingBaySnapshot,
  resolveProvingBayCenter,
  snapshotProvingBay,
} from '../../../sim/systems/provingBay';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
  type ProvingDummiesRig,
} from './provingDummies';

export function createProvingDisplay(group: THREE.Group) {
  let provingDummies: ProvingDummiesRig | null = null;
  let provingSnapshot: ProvingBaySnapshot | null = null;
  let provingLevel: Sim['level'] | null = null;
  function syncProvingDummies(s: Sim): void {
    if (s.level.theme !== 'hub') {
      if (provingDummies) {
        provingDummies.dispose();
        provingDummies = null;
      }
      provingSnapshot = null;
      provingLevel = null;
      return;
    }

    if (!provingDummies) {
      provingDummies = createProvingDummiesRig(group);
    } else if (provingDummies.group.parent !== group) {
      group.add(provingDummies.group);
    }
    provingDummies.group.visible = true;

    if (s.provingBay) {
      provingSnapshot = snapshotProvingBay(s.provingBay);
      provingLevel = s.level;
    } else if (provingLevel !== s.level || !provingSnapshot) {
      const center = resolveProvingBayCenter(s.level);
      const bay = createProvingBay({
        seed: s.level.seed,
        initialMode: 'single_standin',
        center,
      });
      provingSnapshot = snapshotProvingBay(bay);
      provingLevel = s.level;
    }

    provingDummies.sync(provingSnapshot);
  }

  return {
    sync: syncProvingDummies,
    visibleCount: () => provingDummies?.visibleCount() ?? 0,
    dispose() {
      provingDummies?.dispose();
      provingDummies = null;
      provingSnapshot = null;
      provingLevel = null;
      disposeSharedProvingDummyCache();
    },
  };
}
