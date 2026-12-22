/** Body and accent material of one weapon, driven by three uniforms: unlocked, calibration, pulse. */

import { color, float, mix, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../../sim/items';
import { HUB_WEAPON_COLORS } from './layout.data';

export function createSlotMaterials(weaponClass: WeaponClass): {
  bodyMaterial: THREE.MeshStandardNodeMaterial;
  accentMaterial: THREE.MeshStandardNodeMaterial;
  uUnlock: THREE.UniformNode<'float', number>;
  uCalib: THREE.UniformNode<'float', number>;
  uPulse: THREE.UniformNode<'float', number>;
} {
  const uUnlock = uniform(0);
  const uCalib = uniform(0);
  const uPulse = uniform(0.5);

  const cyanC = color(HUB_WEAPON_COLORS.cyan);
  const sodiumC = color(HUB_WEAPON_COLORS.sodium);
  const lockedC = color(HUB_WEAPON_COLORS.lockedSilhouette);
  const unlockedBodyC = color(HUB_WEAPON_COLORS.unlockedTitanium);
  const dimGlowC = color(HUB_WEAPON_COLORS.dimLocked);

  const glowTint = mix(cyanC, sodiumC, uCalib.mul(0.55));

  const bodyMaterial = new THREE.MeshStandardNodeMaterial();
  bodyMaterial.name = `hub_rack_body_${weaponClass}`;
  bodyMaterial.colorNode = mix(lockedC, unlockedBodyC, uUnlock);
  bodyMaterial.roughnessNode = mix(float(0.84), float(0.3), uUnlock);
  bodyMaterial.metalnessNode = mix(float(0.42), float(0.86), uUnlock);
  bodyMaterial.emissiveNode = mix(
    dimGlowC.mul(0.05),
    glowTint.mul(float(0.14).add(uCalib.mul(0.28)).add(uPulse.mul(0.12))),
    uUnlock,
  );

  const accentMaterial = new THREE.MeshStandardNodeMaterial();
  accentMaterial.name = `hub_rack_accent_${weaponClass}`;
  accentMaterial.colorNode = mix(lockedC, glowTint, uUnlock);
  accentMaterial.roughnessNode = mix(float(0.75), float(0.2), uUnlock);
  accentMaterial.metalnessNode = mix(float(0.25), float(0.12), uUnlock);
  accentMaterial.emissiveNode = mix(
    dimGlowC.mul(0.04),
    glowTint.mul(float(0.95).add(uCalib.mul(0.95)).add(uPulse.mul(0.35))),
    uUnlock,
  );

  return { bodyMaterial, accentMaterial, uUnlock, uCalib, uPulse };
}
