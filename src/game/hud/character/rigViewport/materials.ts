/** Materials of the K-04 preview. */

import * as THREE from 'three/webgpu';
import { TIER_COLORS } from '../../../../sim/items';
import { type ArmorPreviewSlot, K04_COUTURE_PALETTE } from './palette.data';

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
      emissiveIntensity: 0.12,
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

  const makeSlotMat = (slot: ArmorPreviewSlot): THREE.MeshStandardNodeMaterial => {
    const m = trackMat(
      new THREE.MeshStandardNodeMaterial({
        color: TIER_COLORS[1],
        emissive: TIER_COLORS[1],
        emissiveIntensity: 0.08,
        roughness: 0.32,
        metalness: 0.65,
      }),
    );
    m.name = `k04_slot_accent_${slot}`;
    return m;
  };

  const slotMaterials: Record<ArmorPreviewSlot, THREE.MeshStandardNodeMaterial> = {
    head: makeSlotMat('head'),
    chest: makeSlotMat('chest'),
    gloves: makeSlotMat('gloves'),
    boots: makeSlotMat('boots'),
    lanyard: makeSlotMat('lanyard'),
  };

  return {
    ceramicMat,
    visorMat,
    carapaceMat,
    crimsonMat,
    liningMat,
    titaniumMat,
    accentGlowMat,
    slotMaterials,
  };
}
