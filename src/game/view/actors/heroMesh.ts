/**
 * Bespoke Couture-Sci-Fi Hero Mesh for Unit K-04 (ref-48, ref-51, ref-52, ref-53, ref-54).
 *
 * Replaces the chunky cartoon KayKit mesh on the player while mounting directly onto the
 * live 41-joint animated skeleton bones (hips, spine, chest, head, arms, legs, feet) so all
 * walk/run/strafe/dodge/attack animations drive a sleek, realistic-proportion sci-fi silhouette:
 *  - Gloss-white spherical helmet with pitch-black mirror bubble visor & Sputnik wire antennae
 *  - Matte-black sculpted carapace chest with brushed bronze/titanium seams & dorsal cable pack
 *  - Asymmetric arterial-crimson right shoulder pauldron
 *  - Long split charcoal coat-tails with arterial-crimson inner lining
 *  - Contrasting sleek white armored legs & matte-black articulated combat boots
 */
import * as THREE from 'three/webgpu';
import type { CharacterRig } from './character';
import { GeoBuilder } from './prop-geo';

const WHITE_SHELL = 0xebedf2;
const SILVER = 0xb8bec8;
const CHARCOAL = 0x16181e;
const MATTE_BLACK = 0x090a0d;
const BRONZE = 0x8c7456;
const CRIMSON = 0xd91834;
const CYAN_LED = 0x38f2ff;

export interface HeroVisual {
  readonly attachments: THREE.Object3D[];
  dispose(): void;
}

function makePart(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
  pos?: [number, number, number],
  rot?: [number, number, number],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildHelmetGeo(): THREE.BufferGeometry {
  // ref-48.jpg + ref-54.jpg: Gloss-white spherical helmet + deep black bubble visor + Sputnik antennae.
  const b = new GeoBuilder();
  // Main sleek white helmet dome (slightly elongated front-to-back).
  b.sphere(0.24, 14, WHITE_SHELL, 0.06, { p: [0, 0.16, -0.01], s: [0.96, 1.02, 1.06] });
  // Deep pitch-black reflective bubble visor covering the front face (+Z).
  b.sphere(0.225, 14, MATTE_BLACK, 0.02, { p: [0, 0.155, 0.065], s: [0.88, 0.84, 0.78] });
  // Subtle forehead brow ridge & metallic crown strip.
  b.box(0.055, 0.04, 0.34, SILVER, 0, { p: [0, 0.37, -0.02] });
  // Side circular ear transducer pods.
  for (const s of [-1, 1] as const) {
    b.cyl(0.065, 0.065, 0.045, 12, SILVER, 0, { p: [s * 0.22, 0.15, -0.01], r: [0, 0, Math.PI / 2] });
    b.cyl(0.038, 0.038, 0.052, 10, MATTE_BLACK, 0, { p: [s * 0.225, 0.15, -0.01], r: [0, 0, Math.PI / 2] });
  }
  // Swept-back Sputnik thin titanium wire antennae (ref-54.jpg).
  b.cyl(0.004, 0.007, 0.56, 5, SILVER, 0.2, { p: [-0.12, 0.44, -0.18], r: [-0.55, 0, 0.22] });
  b.cyl(0.004, 0.007, 0.48, 5, SILVER, 0.2, { p: [0.14, 0.4, -0.16], r: [-0.5, 0, -0.26] });
  b.cyl(0.003, 0.005, 0.38, 5, CRIMSON, 0.8, { p: [0.02, 0.42, -0.22], r: [-0.72, 0, 0.05] });
  // Matte-black ribbed neck seal collar.
  b.cyl(0.14, 0.16, 0.14, 12, CHARCOAL, 0, { p: [0, -0.02, 0] });
  // Tiny crisp cyan telemetry status pinpoint on temple.
  b.sphere(0.014, 6, CYAN_LED, 3.2, { p: [0.22, 0.22, 0.05] });
  return b.build();
}

function buildChestGeo(): THREE.BufferGeometry {
  // ref-48.jpg + ref-51.jpg + ref-52.jpg: Matte-black sculpted athletic carapace + crimson right pauldron.
  const b = new GeoBuilder();
  // Tapered athletic chest armor.
  b.box(0.42, 0.44, 0.25, CHARCOAL, 0, { p: [0, 0.18, 0] });
  // Sculpted matte-black pectoral plates + bronze sternum trim (ref-51.jpg).
  b.box(0.36, 0.22, 0.27, MATTE_BLACK, 0, { p: [0, 0.24, 0.015] });
  b.box(0.035, 0.32, 0.285, BRONZE, 0.15, { p: [0, 0.2, 0.01] });
  b.box(0.3, 0.024, 0.28, BRONZE, 0.15, { p: [0, 0.29, 0.01] });
  // High architectural tech collar.
  b.cyl(0.17, 0.2, 0.1, 10, MATTE_BLACK, 0, { p: [0, 0.4, -0.01] });
  // Asymmetric arterial-crimson right shoulder pauldron (ref-48.jpg).
  b.sphere(0.145, 10, CRIMSON, 0.2, { p: [-0.26, 0.31, 0], s: [0.95, 0.85, 1.05] });
  b.box(0.04, 0.06, 0.18, WHITE_SHELL, 0.2, { p: [-0.32, 0.32, 0] });
  // Sleek matte-black left shoulder pauldron with silver trim.
  b.sphere(0.13, 10, MATTE_BLACK, 0, { p: [0.25, 0.31, 0], s: [0.9, 0.8, 1.0] });
  // Compact dorsal telemetry pack + spine LED strip (readable from top-down camera!).
  b.box(0.24, 0.32, 0.12, MATTE_BLACK, 0, { p: [0, 0.2, -0.17] });
  b.box(0.025, 0.26, 0.025, WHITE_SHELL, 1.8, { p: [0, 0.2, -0.235] });
  b.cyl(0.012, 0.012, 0.24, 6, CRIMSON, 0.4, { p: [-0.14, 0.16, -0.18], r: [0.25, 0, 0.15] });
  return b.build();
}

function buildHipsAndCoatGeo(): THREE.BufferGeometry {
  // ref-52.jpg + ref-54.jpg: Slender waist harness + long split charcoal coat-tails with crimson lining.
  const b = new GeoBuilder();
  b.box(0.34, 0.18, 0.22, MATTE_BLACK, 0, { p: [0, 0.02, 0] });
  b.box(0.36, 0.05, 0.24, BRONZE, 0.1, { p: [0, 0.08, 0] });
  // Split flowing back/side coat-tails (charcoal exterior, arterial-crimson interior lining!).
  for (const s of [-1, 1] as const) {
    // Exterior charcoal tail panel.
    b.box(0.2, 0.68, 0.028, CHARCOAL, 0, {
      p: [s * 0.14, -0.32, -0.15],
      r: [0.18, s * 0.22, s * 0.08],
    });
    // Crimson inner lining flashing beneath.
    b.box(0.18, 0.64, 0.014, CRIMSON, 0.28, {
      p: [s * 0.135, -0.31, -0.132],
      r: [0.18, s * 0.22, s * 0.08],
    });
  }
  return b.build();
}

function buildUpperLimbGeo(color: number, radius: number, len: number, dir = 1): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(radius * 0.9, radius, len, 8, color, 0, { p: [0, dir * len * 0.5, 0] });
  return b.build();
}

function buildForearmGeo(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.058, 0.072, 0.34, 8, CHARCOAL, 0, { p: [0, -0.17, 0] });
  // Silver bracer + sharp crimson wrist cuff (ref-53.jpg).
  b.cyl(0.068, 0.076, 0.16, 8, SILVER, 0, { p: [0, -0.2, 0] });
  b.cyl(0.072, 0.072, 0.035, 8, CRIMSON, 0.45, { p: [0, -0.28, 0] });
  return b.build();
}

function buildShinGeo(): THREE.BufferGeometry {
  // ref-52.jpg: Sleek contrasting alabaster-white armored lower leg + matte-black knee cap.
  const b = new GeoBuilder();
  b.cyl(0.074, 0.092, 0.46, 8, WHITE_SHELL, 0.04, { p: [0, -0.23, 0] });
  b.box(0.09, 0.1, 0.11, MATTE_BLACK, 0, { p: [0, -0.04, 0.03] });
  return b.build();
}

function buildBootGeo(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.box(0.11, 0.09, 0.26, MATTE_BLACK, 0, { p: [0, 0.04, 0.05] });
  b.box(0.115, 0.025, 0.27, SILVER, 0, { p: [0, 0.01, 0.05] });
  return b.build();
}

/**
 * Mounts the sleek couture-sci-fi K-04 mesh onto the live animated skeleton bones
 * and hides the underlying cartoon KayKit mesh.
 */
export function attachHeroMesh(rig: CharacterRig): HeroVisual {
  // Hide the chunky cartoon KayKit geometry while keeping its live 41-bone animation skeleton!
  rig.mesh.visible = false;

  // 3 distinct PBR materials for editorial material separation:
  // 1) Glossy porcelain/ceramic shell & mirror visor (crisp matcap-like specular rim)
  const ceramicMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.1,
    metalness: 0.22,
  });
  ceramicMat.name = 'hero-k04-ceramic';
  // 2) Matte architectural carbon carapace & tailored split coat-tails
  const carapaceMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.14,
  });
  carapaceMat.name = 'hero-k04-carapace';
  // 3) Brushed titanium bracers, crimson alloy trim & articulated boots
  const alloyMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.82,
  });
  alloyMat.name = 'hero-k04-alloy';

  const geos: THREE.BufferGeometry[] = [];
  const attachments: THREE.Object3D[] = [];
  const byName = new Map<string, THREE.Bone>();
  for (const b of rig.bones) byName.set(b.name.toLowerCase(), b);

  const addToBone = (
    boneName: string,
    geo: THREE.BufferGeometry,
    name: string,
    mat: THREE.Material = carapaceMat,
  ) => {
    geos.push(geo);
    const bone = byName.get(boneName);
    if (!bone) return;
    const mesh = makePart(geo, mat, name);
    bone.add(mesh);
    attachments.push(mesh);
  };

  addToBone('head', buildHelmetGeo(), 'k04-helmet', ceramicMat);
  addToBone('chest', buildChestGeo(), 'k04-chest', carapaceMat);
  addToBone('hips', buildHipsAndCoatGeo(), 'k04-hips-coat', carapaceMat);
  addToBone('upperarm.l', buildUpperLimbGeo(CHARCOAL, 0.082, 0.34, -1), 'k04-uarm-l', carapaceMat);
  addToBone('upperarm.r', buildUpperLimbGeo(CHARCOAL, 0.082, 0.34, -1), 'k04-uarm-r', carapaceMat);
  addToBone('lowerarm.l', buildForearmGeo(), 'k04-larm-l', alloyMat);
  addToBone('lowerarm.r', buildForearmGeo(), 'k04-larm-r', alloyMat);
  addToBone('upperleg.l', buildUpperLimbGeo(WHITE_SHELL, 0.105, 0.44, -1), 'k04-uleg-l', ceramicMat);
  addToBone('upperleg.r', buildUpperLimbGeo(WHITE_SHELL, 0.105, 0.44, -1), 'k04-uleg-r', ceramicMat);
  addToBone('lowerleg.l', buildShinGeo(), 'k04-lleg-l', ceramicMat);
  addToBone('lowerleg.r', buildShinGeo(), 'k04-lleg-r', ceramicMat);
  addToBone('foot.l', buildBootGeo(), 'k04-boot-l', alloyMat);
  addToBone('foot.r', buildBootGeo(), 'k04-boot-r', alloyMat);

  return {
    attachments,
    dispose() {
      for (const a of attachments) a.removeFromParent();
      for (const g of geos) g.dispose();
      ceramicMat.dispose();
      carapaceMat.dispose();
      alloyMat.dispose();
      rig.mesh.visible = true;
    },
  };
}
