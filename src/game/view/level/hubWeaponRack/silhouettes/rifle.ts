/** Silhouette of the rifle. */

import * as THREE from 'three/webgpu';
import { addPart } from './addPart';

export function buildRifleSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const upright = new THREE.Group();
  upright.name = 'rifle_upright_frame';
  upright.position.set(-0.04, 0.42, 0);
  upright.rotation.set(0, 0, Math.PI / 2);
  group.add(upright);

  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  addPart(upright, geos, 'rifle_stock', new THREE.BoxGeometry(0.3, 0.075, 0.046), bodyMat, [-0.2, 0.04, 0]);
  addPart(
    upright,
    geos,
    'rifle_pistol_grip',
    new THREE.BoxGeometry(0.055, 0.115, 0.042),
    bodyMat,
    [-0.01, -0.02, 0],
    [0, 0, 0.25],
  );
  addPart(
    upright,
    geos,
    'rifle_receiver',
    new THREE.BoxGeometry(0.32, 0.076, 0.062),
    bodyMat,
    [0.11, 0.06, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_rail_left',
    new THREE.BoxGeometry(0.76, 0.022, 0.013),
    bodyMat,
    [0.62, 0.06, -0.019],
  );
  addPart(
    upright,
    geos,
    'rifle_rail_right',
    new THREE.BoxGeometry(0.76, 0.022, 0.013),
    bodyMat,
    [0.62, 0.06, 0.019],
  );
  addPart(
    upright,
    geos,
    'rifle_charge_core',
    new THREE.BoxGeometry(0.7, 0.01, 0.01),
    accentMat,
    [0.62, 0.06, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_muzzle_brake',
    new THREE.CylinderGeometry(0.022, 0.022, 0.055, 12),
    bodyMat,
    [1.01, 0.06, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'rifle_telephoto_scope',
    new THREE.CylinderGeometry(0.032, 0.036, 0.38, 14),
    bodyMat,
    [0.24, 0.14, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'rifle_focus_ring',
    new THREE.TorusGeometry(0.038, 0.006, 6, 16),
    bodyMat,
    [0.28, 0.14, 0],
    [0, Math.PI / 2, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_optic_lens',
    new THREE.CylinderGeometry(0.028, 0.028, 0.01, 14),
    accentMat,
    [0.435, 0.14, 0],
    alongX,
  );
}
