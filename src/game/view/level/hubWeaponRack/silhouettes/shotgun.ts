/** Silhouette of the shotgun. */

import * as THREE from 'three/webgpu';
import { addPart } from './addPart';

export function buildShotgunSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  // Mounted upright (muzzle toward +Y) inside a rack sub-pivot for clean vertical reading.
  const upright = new THREE.Group();
  upright.name = 'shotgun_upright_frame';
  upright.position.set(-0.04, 0.46, 0);
  upright.rotation.set(0, 0, Math.PI / 2);
  group.add(upright);

  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  addPart(
    upright,
    geos,
    'shotgun_stock',
    new THREE.BoxGeometry(0.26, 0.065, 0.052),
    bodyMat,
    [-0.2, 0.04, 0],
  );
  addPart(
    upright,
    geos,
    'shotgun_pistol_grip',
    new THREE.BoxGeometry(0.062, 0.125, 0.046),
    bodyMat,
    [-0.01, -0.02, 0],
    [0, 0, 0.25],
  );
  addPart(
    upright,
    geos,
    'shotgun_receiver',
    new THREE.BoxGeometry(0.28, 0.09, 0.078),
    bodyMat,
    [0.06, 0.065, 0],
  );
  addPart(
    upright,
    geos,
    'shotgun_barrel_left',
    new THREE.CylinderGeometry(0.021, 0.021, 0.56, 14),
    bodyMat,
    [0.44, 0.09, -0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_barrel_right',
    new THREE.CylinderGeometry(0.021, 0.021, 0.56, 14),
    bodyMat,
    [0.44, 0.09, 0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_chamber',
    new THREE.CylinderGeometry(0.026, 0.026, 0.3, 14),
    bodyMat,
    [0.32, 0.036, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_pump_grip',
    new THREE.CylinderGeometry(0.032, 0.032, 0.13, 14),
    bodyMat,
    [0.27, 0.024, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_bore_glow_left',
    new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12),
    accentMat,
    [0.72, 0.09, -0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_bore_glow_right',
    new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12),
    accentMat,
    [0.72, 0.09, 0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_pressure_gauge',
    new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12),
    accentMat,
    [0.14, 0.04, 0.048],
    [Math.PI / 2, 0, 0],
  );
}
