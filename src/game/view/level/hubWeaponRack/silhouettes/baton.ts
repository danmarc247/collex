/** Silhouette of the baton. */

import * as THREE from 'three/webgpu';
import { addPart } from './addPart';

export function buildBatonSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'baton_grip',
    new THREE.CylinderGeometry(0.022, 0.025, 0.24, 12),
    bodyMat,
    [0, 0.24, 0],
  );
  addPart(
    group,
    geos,
    'baton_handguard',
    new THREE.CylinderGeometry(0.04, 0.03, 0.04, 14),
    bodyMat,
    [0, 0.37, 0],
  );
  addPart(
    group,
    geos,
    'baton_core_shaft',
    new THREE.CylinderGeometry(0.017, 0.019, 0.56, 12),
    bodyMat,
    [0, 0.67, 0],
  );
  for (let i = 0; i < 5; i++) {
    addPart(
      group,
      geos,
      `baton_inductor_coil_${i}`,
      new THREE.TorusGeometry(0.028, 0.006, 6, 14),
      bodyMat,
      [0, 0.52 + i * 0.065, 0],
      [Math.PI / 2, 0, 0],
    );
  }
  addPart(
    group,
    geos,
    'baton_arc_bus',
    new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6),
    accentMat,
    [0.022, 0.68, 0.01],
  );
  addPart(
    group,
    geos,
    'baton_tip_collar',
    new THREE.CylinderGeometry(0.026, 0.018, 0.06, 12),
    bodyMat,
    [0, 0.98, 0],
  );
  addPart(group, geos, 'baton_arc_emitter', new THREE.SphereGeometry(0.03, 14, 10), accentMat, [0, 1.04, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    addPart(
      group,
      geos,
      `baton_electrode_${i}`,
      new THREE.CylinderGeometry(0.004, 0.005, 0.075, 5),
      accentMat,
      [Math.cos(a) * 0.03, 1.02, Math.sin(a) * 0.03],
      [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35],
    );
  }
}
