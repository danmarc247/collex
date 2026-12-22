/** Silhouette of the halberd. */

import * as THREE from 'three/webgpu';
import { addPart } from './addPart';

export function buildHalberdSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'halberd_pole',
    new THREE.CylinderGeometry(0.017, 0.019, 1.16, 12),
    bodyMat,
    [0, 0.68, 0],
  );
  addPart(
    group,
    geos,
    'halberd_side_rail',
    new THREE.CylinderGeometry(0.006, 0.006, 0.72, 8),
    bodyMat,
    [0.026, 0.74, 0],
  );
  addPart(
    group,
    geos,
    'halberd_signal_conduit',
    new THREE.CylinderGeometry(0.005, 0.005, 0.66, 6),
    accentMat,
    [-0.02, 0.74, 0.012],
  );
  addPart(
    group,
    geos,
    'halberd_mixer_butt',
    new THREE.BoxGeometry(0.072, 0.16, 0.078),
    bodyMat,
    [0, 0.09, 0],
  );
  addPart(
    group,
    geos,
    'halberd_emitter_housing',
    new THREE.BoxGeometry(0.145, 0.25, 0.125),
    bodyMat,
    [0.02, 1.24, 0],
  );
  addPart(
    group,
    geos,
    'halberd_speaker_cone',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.005),
        new THREE.Vector2(0.022, -0.005),
        new THREE.Vector2(0.052, -0.024),
        new THREE.Vector2(0.062, 0.0),
      ],
      16,
    ),
    bodyMat,
    [0.02, 1.24, 0.064],
    [Math.PI / 2, 0, 0],
  );
  addPart(
    group,
    geos,
    'halberd_speaker_ring',
    new THREE.TorusGeometry(0.058, 0.006, 6, 16),
    accentMat,
    [0.02, 1.24, 0.068],
  );
  addPart(
    group,
    geos,
    'halberd_prong_left',
    new THREE.CylinderGeometry(0.006, 0.009, 0.16, 8),
    accentMat,
    [0.02, 1.46, -0.038],
  );
  addPart(
    group,
    geos,
    'halberd_prong_right',
    new THREE.CylinderGeometry(0.006, 0.009, 0.16, 8),
    accentMat,
    [0.02, 1.46, 0.038],
  );
}
