/** Silhouette of the proptool. */

import * as THREE from 'three/webgpu';
import { addPart } from './addPart';

export function buildProptoolSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'proptool_stand_pole',
    new THREE.CylinderGeometry(0.018, 0.02, 0.9, 12),
    bodyMat,
    [0, 0.52, 0],
  );
  addPart(
    group,
    geos,
    'proptool_gaffer_grip',
    new THREE.CylinderGeometry(0.025, 0.025, 0.2, 12),
    bodyMat,
    [0, 0.22, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_base',
    new THREE.BoxGeometry(0.11, 0.032, 0.045),
    bodyMat,
    [0, 0.96, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_arm_left',
    new THREE.BoxGeometry(0.014, 0.15, 0.032),
    bodyMat,
    [-0.052, 1.03, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_arm_right',
    new THREE.BoxGeometry(0.014, 0.15, 0.032),
    bodyMat,
    [0.052, 1.03, 0],
  );
  addPart(
    group,
    geos,
    'proptool_lamp_can',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.05, 0.0),
        new THREE.Vector2(0.075, 0.03),
        new THREE.Vector2(0.082, 0.16),
        new THREE.Vector2(0.088, 0.17),
        new THREE.Vector2(0.0, 0.17),
      ],
      18,
    ),
    bodyMat,
    [0, 1.02, 0],
    [0.24, 0, 0],
  );
  addPart(
    group,
    geos,
    'proptool_gel_lens',
    new THREE.CylinderGeometry(0.074, 0.074, 0.012, 18),
    accentMat,
    [0, 1.19, 0.042],
    [0.24, 0, 0],
  );
  const doorAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
  for (let i = 0; i < doorAngles.length; i++) {
    const r = doorAngles[i] as number;
    const ca = Math.cos(r);
    const sa = Math.sin(r);
    addPart(
      group,
      geos,
      `proptool_barn_door_${i}`,
      new THREE.BoxGeometry(0.125, 0.068, 0.006),
      bodyMat,
      [sa * 0.092, 1.22, 0.045 + ca * 0.092],
      [ca * 0.45, r, 0],
    );
  }
}
