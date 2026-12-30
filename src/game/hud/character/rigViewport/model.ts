/** The K-04 preview figure: turntable, body, shared equipment and the hand for the weapon. */

import * as THREE from 'three/webgpu';
import { castModel } from '../../../view/actors/foundry';
import { createHeroLoadout } from '../../../view/actors/heroLoadout';
import { createHardwareMaterial } from '../../../view/actors/prop-geo';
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

  const mountPiece = (
    id: string,
    key: string,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    rz = 0,
  ) => addPart(`k04_${id}`, trackGeo(castModel(`suit_${key}`)), m, x, y, z, rx, 0, rz);
  const hardware = trackMat(createHardwareMaterial());
  mountPiece('turntable_plinth', 'plinth', hardware, 0, 0, 0);
  mountPiece('turntable_ring', 'inlay', accentGlowMat, 0, 0, 0);
  mountPiece('helmet', 'helmet', ceramicMat, 0, 1.59, 0);
  mountPiece('visor', 'visor', visorMat, 0, 1.59, 0);
  mountPiece('visor_halo', 'signal', accentGlowMat, 0, 1.59, 0);
  mountPiece('harness', 'harness', hardware, 0, 1.59, 0);
  mountPiece('carapace', 'body', carapaceMat, 0, 0, 0);
  for (const side of ['l', 'r'] as const) {
    mountPiece(`coat_${side}`, `coat_${side}`, hardware, 0, 0, 0);
    mountPiece(`lining_${side}`, `lining_${side}`, liningMat, 0, 0, 0);
    const sign = side === 'l' ? 1 : -1;
    const suffix = side === 'l' ? 'left' : 'right';
    mountPiece(
      `pauldron_${suffix}`,
      sign < 0 ? 'pauldron' : 'cap',
      sign < 0 ? crimsonMat : hardware,
      sign * 0.221,
      1.399,
      0,
      0,
      -sign * 0.23,
    );
    mountPiece(
      `arm_${suffix}`,
      'arm',
      hardware,
      sign * 0.232,
      1.27,
      0.018,
      sign < 0 ? -0.19 : -0.07,
      sign * 0.17,
    );
    mountPiece(
      `bracer_${suffix}`,
      'bracer',
      titaniumMat,
      sign * 0.264,
      0.999,
      sign < 0 ? 0.109 : 0.045,
      sign < 0 ? -0.45 : -0.09,
      sign * 0.08,
    );
    mountPiece(
      `hand_${suffix}`,
      'hand',
      hardware,
      sign * 0.275,
      0.831,
      sign < 0 ? 0.178 : 0.06,
      sign < 0 ? -0.2 : 0,
    );
    mountPiece(`thigh_${suffix}`, 'thigh', hardware, sign * 0.092, 693 / 1000, 0);
    mountPiece(`boot_${suffix}`, 'boot', titaniumMat, sign * 0.092, 0.282, 0);
    mountPiece(`sole_${suffix}`, 'foot', hardware, sign * 0.092, 0, 0);
  }
  const loadout = createHeroLoadout();
  const kit = new THREE.Mesh(loadout.geometry, hardware);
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
