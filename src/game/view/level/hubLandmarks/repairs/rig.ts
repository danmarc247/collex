/**
 * The repair site of an outpost: one merged mesh per state in the shared kit material, and only one of
 * them is drawn. The light is steady, so it is the same with *Reduce flashing* and *Reduced motion*.
 */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { type ObservedRepair, readRepair } from '../../../../../sim/systems';
import type { Sim } from '../../../../../sim/world/sim';
import { DETAIL, FX } from '../../kit/partKit';
import { castKit } from '../../props/propBuilders';
import { SITE_LOOKS, type SitePiece } from './sites.data';

export interface RepairSiteRig {
  readonly broken: THREE.Mesh;
  readonly repaired: THREE.Mesh;
  /** Shows the state the character has reached. */
  sync(sim: Sim): void;
  dispose(): void;
}

function pieceGeometry({
  cast,
  at,
  turn = [0, 0, 0],
  scale = 1,
  lit = false,
}: SitePiece): THREE.BufferGeometry {
  const geo = castKit(cast, FX.NONE);
  if (!lit) {
    const surf = geo.getAttribute('aSurf');
    const mat = geo.getAttribute('aMat');
    for (let i = 0; i < surf.count; i++) {
      if (surf.getX(i) === 0) continue;
      surf.setX(i, 0);
      mat.setX(i, DETAIL.PLASTIC);
    }
  }
  return geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(scale, scale, scale),
    ),
  );
}

function stateMesh(name: string, pieces: readonly SitePiece[], material: THREE.Material): THREE.Mesh {
  const parts = pieces.map(pieceGeometry);
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error(`${name}: the kit pieces do not fit together`);
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  return mesh;
}

/** Null outside the outposts. The material stays with the level. */
export function createRepairSiteRig(
  group: THREE.Group,
  material: THREE.Material,
  sim: Sim,
): RepairSiteRig | null {
  const site = readRepair(sim);
  if (!site) return null;
  const look = SITE_LOOKS[site.site];
  const broken = stateMesh('repair-site-broken', look.broken, material);
  const repaired = stateMesh('repair-site-repaired', look.repaired, material);
  for (const mesh of [broken, repaired]) {
    mesh.position.set(site.x, 0, site.z);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  const show = (repair: ObservedRepair | null): void => {
    if (repair?.site !== site.site) return; // the next level is loading behind this view
    broken.visible = !repair.repaired;
    repaired.visible = repair.repaired;
  };
  show(site);
  return {
    broken,
    repaired,
    sync: (now) => show(readRepair(now)),
    dispose() {
      for (const mesh of [broken, repaired]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    },
  };
}
