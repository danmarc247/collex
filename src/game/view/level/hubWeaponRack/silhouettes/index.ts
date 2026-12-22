/** Builder of the silhouette for each weapon class. */

import type * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../../../sim/items';
import { buildBatonSilhouette } from './baton';
import { buildHalberdSilhouette } from './halberd';
import { buildProptoolSilhouette } from './proptool';
import { buildRifleSilhouette } from './rifle';
import { buildShotgunSilhouette } from './shotgun';

export const SILHOUETTE_BUILDERS: Record<
  WeaponClass,
  (
    group: THREE.Group,
    bodyMat: THREE.Material,
    accentMat: THREE.Material,
    geos: THREE.BufferGeometry[],
  ) => void
> = {
  halberd: buildHalberdSilhouette,
  baton: buildBatonSilhouette,
  shotgun: buildShotgunSilhouette,
  rifle: buildRifleSilhouette,
  proptool: buildProptoolSilhouette,
};
