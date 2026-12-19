/**
 * Sleek Hard-Surface Sci-Fi Chassis Builder for Enemies & Outpost Units (Zero Medieval Models!).
 *
 * Replaces all cartoon KayKit medieval knights/skeletons by hiding the legacy mesh and
 * mounting articulated dark-titanium / obsidian cybernetic armor plates, angular visor helmets,
 * and single crisp optic slits directly onto the live animated skeleton bones.
 */
import * as THREE from 'three/webgpu';
import type { EnemyKind } from '../../../sim/level/schema';
import type { CharacterRig } from './character';

export interface SciFiChassis {
  dispose(): void;
}

function findBone(root: THREE.Object3D, names: readonly string[]): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (hit) return;
    const n = o.name.toLowerCase();
    for (const target of names) {
      if (n === target || n.endsWith(target)) {
        hit = o;
        return;
      }
    }
  });
  return hit;
}

const ARCHETYPE_PALETTE: Record<string, { body: number; plate: number; optic: number; bulk: number }> = {
  standin: { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 },
  runner: { body: 0x111318, plate: 0x202630, optic: 0x18e0d0, bulk: 0.84 },
  enforcer: { body: 0x181c24, plate: 0x3a4250, optic: 0xff8a1f, bulk: 1.24 },
  heretic: { body: 0x16121c, plate: 0x2e2438, optic: 0xd926ff, bulk: 1.04 },
  understudy: { body: 0x0b0d12, plate: 0xd0d4dc, optic: 0xff2442, bulk: 1.38 },
  cast: { body: 0x1c2028, plate: 0x454e5c, optic: 0x18e0d0, bulk: 1.02 },
};

export function attachSciFiChassis(
  rig: CharacterRig,
  kind: EnemyKind | 'cast',
  elite: boolean,
): SciFiChassis {
  // Hide the legacy cartoon medieval KayKit mesh completely.
  rig.mesh.visible = false;

  const pal = ARCHETYPE_PALETTE[kind] ?? { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 };
  const b = pal.bulk;
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const attached: THREE.Object3D[] = [];

  const mkMat = (color: number, roughness: number, metalness: number, emissive?: number) => {
    const m = new THREE.MeshStandardNodeMaterial({ color, roughness, metalness });
    if (emissive !== undefined) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = elite ? 2.4 : 1.7;
    }
    mats.push(m);
    return m;
  };
  const add = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const mount = (bone: THREE.Object3D | null, obj: THREE.Object3D) => {
    if (!bone) return;
    bone.add(obj);
    attached.push(obj);
  };

  const darkMat = mkMat(pal.body, 0.48, 0.62);
  const plateMat = mkMat(elite ? 0xd8dce4 : pal.plate, 0.28, 0.78);
  const opticMat = mkMat(0x050507, 0.1, 0.1, pal.optic);

  const head = findBone(rig.root, ['head']);
  const chest = findBone(rig.root, ['chest', 'spine']);
  const hips = findBone(rig.root, ['hips', 'pelvis']);
  const armL = findBone(rig.root, ['upperarm.l', 'arm.l']);
  const armR = findBone(rig.root, ['upperarm.r', 'arm.r']);
  const foreL = findBone(rig.root, ['lowerarm.l', 'forearm.l']);
  const foreR = findBone(rig.root, ['lowerarm.r', 'forearm.r']);
  const thighL = findBone(rig.root, ['upperleg.l', 'thigh.l']);
  const thighR = findBone(rig.root, ['upperleg.r', 'thigh.r']);
  const shinL = findBone(rig.root, ['lowerleg.l', 'shin.l']);
  const shinR = findBone(rig.root, ['lowerleg.r', 'shin.r']);

  // Angular faceted cyber-helmet + piercing optic visor slit (zero medieval helmets!).
  if (head) {
    const g = new THREE.Group();
    const helm = new THREE.Mesh(add(new THREE.OctahedronGeometry(0.19 * b, 1)), plateMat);
    helm.scale.set(0.92, 1.08, 1.05);
    helm.position.set(0, 0.17, 0);
    helm.castShadow = true;
    const visor = new THREE.Mesh(add(new THREE.BoxGeometry(0.26 * b, 0.045 * b, 0.1 * b)), opticMat);
    visor.position.set(0, 0.17, 0.14 * b);
    g.add(helm, visor);
    mount(head, g);
  }

  // Faceted armored cyber-torso + dorsal spine pack + shoulder pauldrons.
  if (chest) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(add(new THREE.CylinderGeometry(0.24 * b, 0.18 * b, 0.44, 6)), darkMat);
    torso.scale.set(1.12, 1, 0.78);
    torso.position.set(0, 0.16, 0);
    torso.castShadow = true;
    const breastplate = new THREE.Mesh(add(new THREE.BoxGeometry(0.38 * b, 0.26, 0.24 * b)), plateMat);
    breastplate.position.set(0, 0.22, 0.05);
    breastplate.castShadow = true;
    const spine = new THREE.Mesh(add(new THREE.BoxGeometry(0.18 * b, 0.34, 0.14 * b)), plateMat);
    spine.position.set(0, 0.2, -0.16 * b);
    const coreLed = new THREE.Mesh(add(new THREE.BoxGeometry(0.08 * b, 0.03, 0.04)), opticMat);
    coreLed.position.set(0, 0.24, 0.18 * b);
    g.add(torso, breastplate, spine, coreLed);
    mount(chest, g);
  }

  if (hips) {
    const pelvis = new THREE.Mesh(add(new THREE.CylinderGeometry(0.18 * b, 0.16 * b, 0.22, 6)), darkMat);
    pelvis.castShadow = true;
    mount(hips, pelvis);
  }

  // Articulated cyber-limbs extending along -Y (matching KayKit bone orientation).
  const armGeo = add(new THREE.CylinderGeometry(0.068 * b, 0.056 * b, 0.34, 6));
  const foreGeo = add(new THREE.CylinderGeometry(0.058 * b, 0.046 * b, 0.32, 6));
  const thighGeo = add(new THREE.CylinderGeometry(0.095 * b, 0.075 * b, 0.44, 6));
  const shinGeo = add(new THREE.CylinderGeometry(0.075 * b, 0.055 * b, 0.44, 6));

  const placeLimb = (
    bone: THREE.Object3D | null,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    yOff: number,
  ) => {
    if (!bone) return;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, yOff, 0);
    m.castShadow = true;
    mount(bone, m);
  };
  placeLimb(armL, armGeo, plateMat, -0.15);
  placeLimb(armR, armGeo, plateMat, -0.15);
  placeLimb(foreL, foreGeo, darkMat, -0.14);
  placeLimb(foreR, foreGeo, darkMat, -0.14);
  placeLimb(thighL, thighGeo, darkMat, -0.2);
  placeLimb(thighR, thighGeo, darkMat, -0.2);
  placeLimb(shinL, shinGeo, plateMat, -0.2);
  placeLimb(shinR, shinGeo, plateMat, -0.2);

  return {
    dispose() {
      for (const o of attached) o.removeFromParent();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      rig.mesh.visible = true;
    },
  };
}
