/** The K-04 preview figure: turntable, body, shared equipment and the hand for the weapon. */

import * as THREE from 'three/webgpu';
import { sphereCap } from '../../../view/actors/hero-geo';
import { createHeroLoadout } from '../../../view/actors/heroLoadout';
import { createCoutureMaterials } from './materials';

export interface CoutureRigParts {
  readonly rigGroup: THREE.Group;
  readonly handSocketR: THREE.Group;
  readonly loadout: ReturnType<typeof createHeroLoadout>;
  readonly accentGlowMat: THREE.MeshStandardNodeMaterial;
  readonly visorMat: THREE.MeshPhysicalNodeMaterial;
  readonly dispose: () => void;
}

export function buildCoutureK04Preview(): CoutureRigParts {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const { ceramicMat, visorMat, carapaceMat, crimsonMat, liningMat, titaniumMat, accentGlowMat } =
    createCoutureMaterials(trackMat);

  const rigGroup = new THREE.Group();
  rigGroup.name = 'k04_preview_rig';

  const addPart = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    rigGroup.add(m);
    return m;
  };

  // Pedestal turntable base
  addPart(
    'k04_turntable_plinth',
    trackGeo(new THREE.CylinderGeometry(0.46, 0.5, 0.04, 28)),
    carapaceMat,
    0,
    -0.02,
    0,
  );
  addPart(
    'k04_turntable_ring',
    trackGeo(new THREE.TorusGeometry(0.47, 0.008, 8, 36)),
    accentGlowMat,
    0,
    0.002,
    0,
    Math.PI / 2,
    0,
    0,
  );

  // Spherical glossy white ceramic helmet & bubble visor
  addPart('k04_helmet', trackGeo(new THREE.SphereGeometry(0.15, 24, 18)), ceramicMat, 0, 1.59, 0);
  addPart(
    'k04_visor',
    trackGeo(sphereCap(new THREE.Vector3(), 0.156, new THREE.Vector3(0, 0, 1), Math.PI * 0.29, 32, 10)),
    visorMat,
    0,
    1.59,
    0,
  );
  addPart(
    'k04_visor_halo',
    trackGeo(new THREE.TorusGeometry(0.123, 0.006, 8, 28)),
    accentGlowMat,
    0,
    1.59,
    0.096,
  );

  // Matte charcoal carapace & crimson-lined split coat-tails
  addPart('k04_carapace', trackGeo(new THREE.BoxGeometry(0.32, 0.48, 0.2)), carapaceMat, 0, 1.18, 0);
  addPart('k04_collar', trackGeo(new THREE.CylinderGeometry(0.08, 0.105, 0.09, 16)), carapaceMat, 0, 1.44, 0);
  addPart(
    'k04_coat_left',
    trackGeo(new THREE.BoxGeometry(0.15, 0.56, 0.025)),
    carapaceMat,
    0.1,
    0.68,
    -0.095,
    0.08,
    0,
    -0.06,
  );
  addPart(
    'k04_coat_right',
    trackGeo(new THREE.BoxGeometry(0.15, 0.56, 0.025)),
    carapaceMat,
    -0.1,
    0.68,
    -0.095,
    0.08,
    0,
    0.06,
  );
  addPart(
    'k04_coat_lining_left',
    trackGeo(new THREE.BoxGeometry(0.135, 0.53, 0.01)),
    liningMat,
    0.1,
    0.68,
    -0.08,
    0.08,
    0,
    -0.06,
  );
  addPart(
    'k04_coat_lining_right',
    trackGeo(new THREE.BoxGeometry(0.135, 0.53, 0.01)),
    liningMat,
    -0.1,
    0.68,
    -0.08,
    0.08,
    0,
    0.06,
  );

  // Asymmetric arterial-crimson right pauldron (#FF2442) + secondary left shoulder cap
  addPart(
    'k04_pauldron_right',
    trackGeo(new THREE.SphereGeometry(0.115, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    crimsonMat,
    -0.23,
    1.36,
    0,
    0,
    0,
    0.28,
  );
  addPart(
    'k04_pauldron_left',
    trackGeo(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    carapaceMat,
    0.21,
    1.35,
    0,
    0,
    0,
    -0.22,
  );

  // Arms + brushed titanium bracers
  addPart(
    'k04_arm_left',
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.24, 6, 12)),
    carapaceMat,
    0.23,
    1.16,
    0.02,
    0.08,
    0,
    -0.12,
  );
  addPart(
    'k04_arm_right',
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.24, 6, 12)),
    carapaceMat,
    -0.23,
    1.16,
    0.04,
    -0.22,
    0,
    0.12,
  );
  addPart(
    'k04_bracer_left',
    trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 14)),
    titaniumMat,
    0.26,
    0.92,
    0.04,
    -0.1,
    0,
    -0.08,
  );
  addPart(
    'k04_bracer_right',
    trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 14)),
    titaniumMat,
    -0.26,
    0.94,
    0.12,
    -0.42,
    0,
    0.08,
  );

  // Legs + brushed titanium greaves/boots
  addPart(
    'k04_thigh_left',
    trackGeo(new THREE.CapsuleGeometry(0.058, 0.32, 6, 12)),
    carapaceMat,
    0.1,
    0.66,
    0,
  );
  addPart(
    'k04_thigh_right',
    trackGeo(new THREE.CapsuleGeometry(0.058, 0.32, 6, 12)),
    carapaceMat,
    -0.1,
    0.66,
    0,
  );
  addPart(
    'k04_boot_left',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.046, 0.38, 14)),
    titaniumMat,
    0.1,
    0.24,
    0.01,
  );
  addPart(
    'k04_boot_right',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.046, 0.38, 14)),
    titaniumMat,
    -0.1,
    0.24,
    0.01,
  );
  addPart('k04_sole_left', trackGeo(new THREE.BoxGeometry(0.095, 0.05, 0.19)), carapaceMat, 0.1, 0.025, 0.04);
  addPart(
    'k04_sole_right',
    trackGeo(new THREE.BoxGeometry(0.095, 0.05, 0.19)),
    carapaceMat,
    -0.1,
    0.025,
    0.04,
  );

  const loadout = createHeroLoadout();
  const kit = new THREE.Mesh(
    loadout.geometry,
    trackMat(
      new THREE.MeshStandardNodeMaterial({
        vertexColors: true,
        roughness: 0.36,
        metalness: 0.29,
      }),
    ),
  );
  kit.name = 'k04_loadout';
  rigGroup.add(kit);

  // Right-hand socket hosting the 5-weapon mount rig
  const handSocketR = new THREE.Group();
  handSocketR.name = 'k04_hand_r';
  handSocketR.position.set(-0.28, 0.84, 0.18);
  handSocketR.rotation.set(-0.18, 0.12, 0.06);
  rigGroup.add(handSocketR);

  return {
    rigGroup,
    handSocketR,
    loadout,
    accentGlowMat,
    visorMat,
    dispose() {
      loadout.dispose();
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}
