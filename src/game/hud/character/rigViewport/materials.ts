/** Materials of the K-04 preview. */

import { attribute, positionGeometry } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { brushedAlloy } from '../../../view/actors/alloy';
import { press } from '../../../view/actors/patina';
import { K04_COUTURE_PALETTE } from './palette.data';

/** `trackMat` keeps each material for disposal. */
export function createCoutureMaterials(trackMat: <T extends THREE.Material>(mat: T) => T) {
  // Strict 3-material PBR split + brushed titanium + glowing accent nodes.
  const ceramicMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.ceramicHelmet,
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  ceramicMat.name = 'k04_preview_ceramic';

  const visorMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.bubbleVisor,
      roughness: 0.1,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: K04_COUTURE_PALETTE.baselineCyan,
      emissiveIntensity: 0.012,
    }),
  );
  visorMat.name = 'k04_preview_visor';

  const carapaceMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.charcoalCarapace,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  carapaceMat.name = 'k04_preview_carapace';

  const crimsonMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.crimsonPauldron,
      roughness: 0.2,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  crimsonMat.name = 'k04_preview_crimson_pauldron';

  const liningMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.coatLining,
      roughness: 0.58,
      metalness: 0.06,
    }),
  );
  liningMat.name = 'k04_preview_coat_lining';

  const titaniumMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.brushedTitanium,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  titaniumMat.name = 'k04_preview_titanium';

  const accentGlowMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.baselineCyan,
      emissive: K04_COUTURE_PALETTE.baselineCyan,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
    }),
  );
  accentGlowMat.name = 'k04_preview_accent_glow';

  for (const material of [ceramicMat, crimsonMat, titaniumMat, carapaceMat]) {
    const wear = press(material, positionGeometry, 2.4);
    const paint = attribute<'vec3'>('color', 'vec3');
    material.colorNode = wear ? wear.apply(paint, 0.71, true) : paint;
    brushedAlloy(material);
  }
  return {
    ceramicMat,
    visorMat,
    carapaceMat,
    crimsonMat,
    liningMat,
    titaniumMat,
    accentGlowMat,
  };
}
