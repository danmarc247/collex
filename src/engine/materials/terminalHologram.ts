/**
 * WebGPU & WebGL2-safe TSL Hologram Material for Outpost Terminal Signboards & Projectors.
 *
 * Pure `three/webgpu` + `three/tsl` ONLY (zero `ShaderMaterial`, zero raw GLSL, zero `src/sim` imports).
 * Emissive output is strictly clamped (`<= 3.2`) to respect ACESFilmic + Bloom exposure guards.
 */
import {
  abs,
  clamp,
  dot,
  float,
  floor,
  fract,
  max,
  mix,
  normalView,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

export const MAX_HOLOGRAM_EMISSIVE = 3.2;

export interface TerminalHologramOptions {
  readonly accentHex: number;
  readonly secondaryHex?: number;
  readonly whiteMode?: boolean;
  readonly baseOpacity?: number;
  readonly name?: string;
}

export interface TerminalHologramMaterial {
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly uTime: THREE.UniformNode<'float', number>;
  readonly uIntensity: THREE.UniformNode<'float', number>;
  update(time: number, intensity?: number): void;
  dispose(): void;
}

/**
 * Builds a holographic CRT/projection node material featuring scanline flicker,
 * Fresnel edge rim, and animated telemetry readout bars.
 */
export function createTerminalHologramMaterial(options: TerminalHologramOptions): TerminalHologramMaterial {
  const whiteMode = options.whiteMode ?? false;
  const baseOpacity = Math.max(0.1, Math.min(1, options.baseOpacity ?? 0.84));
  const accentColor = new THREE.Color(options.accentHex);
  const secondaryColor = new THREE.Color(options.secondaryHex ?? 0x18e0d0);

  const uTime = uniform(0);
  const uIntensity = uniform(1);
  const uAccent = uniform(accentColor);
  const uSecondary = uniform(secondaryColor);

  const p = uv();
  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.2);

  // Horizontal scanline carrier + slow vertical sweep bar
  const scanline = sin(p.y.mul(64.0).sub(uTime.mul(6.0)))
    .mul(0.5)
    .add(0.5);
  const sweepDist = abs(fract(p.y.sub(uTime.mul(0.24))).sub(0.5));
  const sweepBar = float(1).sub(smoothstep(0.0, 0.14, sweepDist));

  // Subtle deterministic CRT flicker (bounded in [0.84, 1.0])
  const flicker = sin(uTime.mul(17.3))
    .mul(0.05)
    .add(sin(uTime.mul(8.3)).mul(0.03))
    .add(0.92);

  // Telemetry readout bars (6 horizontal rows with stepped stepped data fill)
  const rowCoord = p.y.mul(6.0);
  const rowIndex = floor(rowCoord);
  const rowFrac = fract(rowCoord);
  const rowBand = smoothstep(0.22, 0.28, rowFrac).mul(float(1).sub(smoothstep(0.72, 0.78, rowFrac)));
  const rowHash = fract(sin(rowIndex.mul(12.9898).add(floor(uTime.mul(0.75)).mul(0.37))).mul(43758.5453));
  const barWidth = rowHash.mul(0.56).add(0.24);
  const barMask = rowBand.mul(step(float(0.1), p.x)).mul(step(p.x, barWidth));

  // Crisp perimeter border frame
  const bx = step(float(0.06), p.x).mul(step(p.x, float(0.94)));
  const by = step(float(0.08), p.y).mul(step(p.y, float(0.92)));
  const border = float(1).sub(bx.mul(by));

  // Color composition + safe emissive clamping <= 3.2
  const baseTint = mix(uAccent, uSecondary, clamp(barMask.add(fresnel.mul(0.6)), 0, 1));
  const patternStrength = clamp(
    border
      .mul(0.95)
      .add(barMask.mul(0.85))
      .add(fresnel.mul(0.75))
      .add(sweepBar.mul(0.35))
      .add(scanline.mul(0.18)),
    0.08,
    1.6,
  );
  const safeIntensity = clamp(uIntensity, 0, 1.8);
  const emissiveRaw = baseTint
    .mul(patternStrength)
    .mul(flicker)
    .mul(safeIntensity)
    .mul(whiteMode ? 0.85 : 1.35);
  const emissiveClamped = emissiveRaw.min(
    vec3(MAX_HOLOGRAM_EMISSIVE, MAX_HOLOGRAM_EMISSIVE, MAX_HOLOGRAM_EMISSIVE),
  );

  const alpha = clamp(
    float(0.16).add(border.mul(0.65)).add(barMask.mul(0.52)).add(fresnel.mul(0.55)).add(scanline.mul(0.14)),
    0.08,
    1.0,
  ).mul(baseOpacity);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    roughness: 0.28,
    metalness: 0.14,
    blending: whiteMode ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  material.name = options.name ?? 'terminal_hologram_mat';
  material.colorNode = vec4(baseTint.mul(whiteMode ? 0.48 : 0.72), alpha);
  material.emissiveNode = emissiveClamped;
  material.opacityNode = alpha;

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
