/**
 * WebGPU & WebGL2-safe TSL Shaders for Sector II Foundry Zones:
 *  - `createSodiumMoltenMaterial`: Convective molten sodium slag & thermal glow (`sodium_lightbox`).
 *  - `createFerrofluidWaveMaterial`: Anisotropic magnetic ferrofluid ripples with `uSurgeLevel` (`ferrofluid_forge`).
 *  - `createAmberDewOverlayMaterial`: Viscous honey-amber condensation & resonance refraction (`amber_dew`).
 *
 * Pure `three/webgpu` + `three/tsl` ONLY (zero `ShaderMaterial`, zero raw GLSL, zero `src/sim` imports).
 * All emissive outputs are strictly clamped (`<= 3.2`).
 */
import {
  abs,
  clamp,
  cos,
  dot,
  float,
  length,
  max,
  mix,
  mx_noise_float,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

export const MAX_FOUNDRY_EMISSIVE = 3.2;

export interface SodiumMoltenMaterial {
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly uTime: THREE.UniformNode<'float', number>;
  readonly uIntensity: THREE.UniformNode<'float', number>;
  update(time: number, intensity?: number): void;
  dispose(): void;
}

export interface FerrofluidWaveMaterial {
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly uTime: THREE.UniformNode<'float', number>;
  readonly uSurgeLevel: THREE.UniformNode<'float', number>;
  update(time: number, surgeLevel?: number): void;
  dispose(): void;
}

export interface AmberDewOverlayMaterial {
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly uTime: THREE.UniformNode<'float', number>;
  readonly uResonance: THREE.UniformNode<'float', number>;
  update(time: number, resonance?: number): void;
  dispose(): void;
}

export interface FoundryShaderOptions {
  readonly transparent?: boolean;
  readonly name?: string;
}

/**
 * Molten sodium pool & crucible glow shader (WebGPU + WebGL 2 parity).
 */
export function createSodiumMoltenMaterial(options: FoundryShaderOptions = {}): SodiumMoltenMaterial {
  const transparent = options.transparent ?? true;
  const uTime = uniform(0);
  const uIntensity = uniform(1);

  const p = uv().sub(0.5).mul(2);
  const radial = length(p);
  const worldXZ = positionWorld.xz;

  const flowCoord = vec2(worldXZ.x.mul(0.95).add(uTime.mul(0.28)), worldXZ.y.mul(0.95).sub(uTime.mul(0.19)));
  const cellA = mx_noise_float(flowCoord.mul(1.8)).mul(0.5).add(0.5);
  const cellB = mx_noise_float(worldXZ.mul(3.1).sub(vec2(uTime.mul(0.35), uTime.mul(0.22))))
    .mul(0.5)
    .add(0.5);
  const convection = clamp(cellA.mul(0.65).add(cellB.mul(0.35)), 0, 1);

  // Bright molten channels vs cooled slag crust islands
  const moltenMask = smoothstep(0.34, 0.72, convection);
  const hotVein = smoothstep(0.68, 0.92, convection);
  const rimPulse = sin(uTime.mul(3.8).sub(radial.mul(6.0)))
    .mul(0.12)
    .add(0.88);
  const poolFalloff = transparent ? smoothstep(0.62, 1.0, radial).oneMinus() : float(1);

  const crustColor = vec3(0.12, 0.07, 0.04);
  const sodiumOrange = vec3(1.0, 0.44, 0.08);
  const sodiumAmber = vec3(1.0, 0.78, 0.28);

  const baseColor = mix(crustColor, sodiumOrange, moltenMask);
  const hotColor = mix(sodiumOrange, sodiumAmber, hotVein);
  const safeIntensity = clamp(uIntensity, 0, 1.8);
  const emissiveRaw = hotColor
    .mul(moltenMask.mul(0.85).add(hotVein.mul(1.1)))
    .mul(rimPulse)
    .mul(poolFalloff)
    .mul(safeIntensity)
    .mul(1.45);
  const emissiveClamped = emissiveRaw.min(
    vec3(MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE),
  );

  const alpha = clamp(poolFalloff.mul(float(0.68).add(moltenMask.mul(0.28))), 0, 0.96);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent,
    depthWrite: !transparent,
    roughness: 0.46,
    metalness: 0.22,
  });
  material.name = options.name ?? 'foundry_sodium_molten_mat';
  material.colorNode = vec4(baseColor, alpha);
  material.emissiveNode = emissiveClamped;
  material.roughnessNode = mix(float(0.76), float(0.28), moltenMask);
  if (transparent) material.opacityNode = alpha;

  let disposed = false;

  return {
    material,
    uTime,
    uIntensity,
    update(time: number, intensity = 1) {
      if (disposed) return;
      uTime.value = Number.isFinite(time) ? time : 0;
      uIntensity.value = Number.isFinite(intensity) ? Math.max(0, Math.min(2.0, intensity)) : 1;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      material.dispose();
    },
  };
}

/**
 * Ferrofluid magnetic wave surface material with live `uSurgeLevel` uniform (`0..1`).
 */
export function createFerrofluidWaveMaterial(options: FoundryShaderOptions = {}): FerrofluidWaveMaterial {
  const transparent = options.transparent ?? true;
  const uTime = uniform(0);
  const uSurgeLevel = uniform(0.25);

  const p = uv().sub(0.5).mul(2);
  const radial = length(p);
  const worldXZ = positionWorld.xz;
  const surge = clamp(uSurgeLevel, 0, 1);

  // Anisotropic ferrofluid magnetic wave interference pattern
  const waveFreq = float(4.2).add(surge.mul(4.5));
  const phaseA = worldXZ.x.mul(waveFreq).add(uTime.mul(float(2.1).add(surge.mul(2.4))));
  const phaseB = worldXZ.y.mul(waveFreq.mul(0.85)).sub(uTime.mul(float(1.7).add(surge.mul(1.8))));
  const spikeA = sin(phaseA.add(cos(phaseB).mul(1.4)))
    .mul(0.5)
    .add(0.5);
  const swirl = mx_noise_float(worldXZ.mul(1.6).add(vec2(uTime.mul(0.25), uTime.negate().mul(0.18))))
    .mul(0.5)
    .add(0.5);
  const crest = smoothstep(float(0.55).sub(surge.mul(0.2)), 0.95, spikeA.mul(0.65).add(swirl.mul(0.35)));

  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.5);

  const darkIron = vec3(0.04, 0.05, 0.07);
  const copperSheen = vec3(0.42, 0.22, 0.12);
  const surgeCyan = vec3(0.09, 0.88, 0.82);

  const baseColor = mix(darkIron, copperSheen, crest.mul(0.55).add(fresnel.mul(0.25)));
  const crestGlow = mix(copperSheen, surgeCyan, clamp(surge.mul(0.85).add(0.15), 0, 1));
  const poolFalloff = transparent ? smoothstep(0.6, 1.0, radial).oneMinus() : float(1);

  const emissiveRaw = crestGlow
    .mul(crest.mul(float(0.35).add(surge.mul(1.15))).add(fresnel.mul(0.35).mul(surge)))
    .mul(poolFalloff);
  const emissiveClamped = emissiveRaw.min(
    vec3(MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE),
  );

  const alpha = clamp(poolFalloff.mul(float(0.76).add(crest.mul(0.2))), 0, 0.96);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent,
    depthWrite: !transparent,
    roughness: 0.24,
    metalness: 0.86,
  });
  material.name = options.name ?? 'foundry_ferrofluid_wave_mat';
  material.colorNode = vec4(baseColor, alpha);
  material.emissiveNode = emissiveClamped;
  material.roughnessNode = mix(float(0.34), float(0.16), crest);
  material.metalnessNode = mix(float(0.72), float(0.92), crest);
  if (transparent) material.opacityNode = alpha;

  let disposed = false;

  return {
    material,
    uTime,
    uSurgeLevel,
    update(time: number, surgeLevel = 0.25) {
      if (disposed) return;
      uTime.value = Number.isFinite(time) ? time : 0;
      uSurgeLevel.value = Number.isFinite(surgeLevel) ? Math.max(0, Math.min(1, surgeLevel)) : 0.25;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      material.dispose();
    },
  };
}

/**
 * Viscous Amber Dew condensation & thermal-magnetic resonance sheen material (`amber_dew`).
 */
export function createAmberDewOverlayMaterial(options: FoundryShaderOptions = {}): AmberDewOverlayMaterial {
  const transparent = options.transparent ?? true;
  const uTime = uniform(0);
  const uResonance = uniform(0.2);

  const p = uv().sub(0.5).mul(2);
  const radial = length(p);
  const worldXZ = positionWorld.xz;
  const res = clamp(uResonance, 0, 1);

  // Cellular honey-amber droplets & slow viscous drift
  const dropField = mx_noise_float(worldXZ.mul(2.4).add(vec2(uTime.mul(0.11), uTime.mul(0.08))))
    .mul(0.5)
    .add(0.5);
  const microBead = mx_noise_float(worldXZ.mul(5.8).sub(vec2(0, uTime.mul(0.16))))
    .mul(0.5)
    .add(0.5);
  const dropletMask = smoothstep(0.45, 0.82, dropField.mul(0.7).add(microBead.mul(0.3)));

  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.1);

  const espressoBase = vec3(0.11, 0.065, 0.025);
  const honeyGold = vec3(0.84, 0.54, 0.14);
  const dewHighlight = vec3(1.0, 0.78, 0.34);

  const poolFalloff = transparent ? smoothstep(0.58, 1.0, radial).oneMinus() : float(1);
  const baseColor = mix(espressoBase, honeyGold, dropletMask.mul(0.78).add(fresnel.mul(0.22)));
  const pulse = sin(uTime.mul(2.4).add(radial.mul(3.5)))
    .mul(0.14)
    .add(0.86);

  const emissiveRaw = mix(honeyGold, dewHighlight, fresnel)
    .mul(dropletMask.mul(0.48).add(fresnel.mul(0.42)))
    .mul(float(0.65).add(res.mul(0.95)))
    .mul(pulse)
    .mul(poolFalloff);
  const emissiveClamped = emissiveRaw.min(
    vec3(MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE, MAX_FOUNDRY_EMISSIVE),
  );

  const alpha = clamp(poolFalloff.mul(float(0.56).add(dropletMask.mul(0.34))), 0, 0.92);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent,
    depthWrite: !transparent,
    roughness: 0.22,
    metalness: 0.18,
  });
  material.name = options.name ?? 'foundry_amber_dew_overlay_mat';
  material.colorNode = vec4(baseColor, alpha);
  material.emissiveNode = emissiveClamped;
  material.roughnessNode = mix(float(0.36), float(0.16), dropletMask);
  if (transparent) material.opacityNode = alpha;

  let disposed = false;

  return {
    material,
    uTime,
    uResonance,
    update(time: number, resonance = 0.2) {
      if (disposed) return;
      uTime.value = Number.isFinite(time) ? time : 0;
      uResonance.value = Number.isFinite(resonance) ? Math.max(0, Math.min(1, resonance)) : 0.2;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      material.dispose();
    },
  };
}
