/**
 * WebGPU & WebGL2-safe TSL Node Material for Diegetic World-Space Terminal Screens.
 *
 * Pure `three/webgpu` + `three/tsl` ONLY (zero `ShaderMaterial`, zero `RawShaderMaterial`,
 * zero `onBeforeCompile`, zero raw GLSL, zero `src/sim` or `src/game` imports).
 * Emissive output is strictly clamped (`<= 2.4`) to respect ACESFilmic + Bloom exposure guards.
 */
import { abs, clamp, float, fract, mix, sin, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';

export const MAX_TERMINAL_SCREEN_EMISSIVE = 2.4;

export interface TerminalScreenMaterialOptions {
  readonly map: THREE.CanvasTexture;
  readonly name?: string;
}

export interface TerminalScreenMaterial {
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly uTime: THREE.UniformNode<'float', number>;
  readonly uIntensity: THREE.UniformNode<'float', number>;
  readonly uFocus: THREE.UniformNode<'float', number>;
  readonly uEntropy: THREE.UniformNode<'float', number>;
  readonly uReducedMotion: THREE.UniformNode<'float', number>;
  update(params: {
    time: number;
    intensity: number;
    focus: number;
    entropy: number;
    reducedMotion: boolean;
  }): void;
  dispose(): void;
}

export function createTerminalScreenMaterial(options: TerminalScreenMaterialOptions): TerminalScreenMaterial {
  const uTime = uniform(0);
  const uIntensity = uniform(0.75);
  const uFocus = uniform(0);
  const uEntropy = uniform(0);
  const uReducedMotion = uniform(0);

  const p = uv();
  const motionScale = float(1).sub(clamp(uReducedMotion, 0, 1));
  const safeEntropy = clamp(uEntropy, 0, 1);

  // Subtle horizontal interference jitter only at elevated Entropy when reducedMotion is off
  const glitchBand = smoothstep(0.72, 0.98, sin(p.y.mul(22.0).add(uTime.mul(4.5))));
  const glitchOffset = sin(uTime.mul(37.0).add(p.y.mul(48.0)))
    .mul(0.0045)
    .mul(safeEntropy)
    .mul(glitchBand)
    .mul(motionScale);
  const sampleUv = vec2(clamp(p.x.add(glitchOffset), 0.001, 0.999), p.y);

  const texSample = texture(options.map, sampleUv);

  // Fine CRT scanlines + slow subtle vertical refresh sweep (disabled under reducedMotion)
  const scanline = sin(p.y.mul(240.0)).mul(0.045).add(0.955);
  const sweepDist = abs(fract(p.y.sub(uTime.mul(0.14).mul(motionScale))).sub(0.5));
  const sweepGlow = float(1)
    .sub(smoothstep(0.0, 0.08, sweepDist))
    .mul(0.08)
    .mul(motionScale);

  // Subtle glass edge vignette
  const edgeX = smoothstep(0.0, 0.04, p.x).mul(smoothstep(0.0, 0.04, float(1).sub(p.x)));
  const edgeY = smoothstep(0.0, 0.04, p.y).mul(smoothstep(0.0, 0.04, float(1).sub(p.y)));
  const vignette = mix(float(0.74), float(1.0), edgeX.mul(edgeY));

  const safeIntensity = clamp(uIntensity, 0.15, 1.75);
  const focusLift = float(1).add(clamp(uFocus, 0, 1).mul(0.18));

  const baseRgb = texSample.rgb.mul(scanline).mul(vignette);
  const emissiveRaw = baseRgb
    .add(vec3(0.02, 0.11, 0.11).mul(sweepGlow))
    .mul(safeIntensity)
    .mul(focusLift);
  const emissiveClamped = emissiveRaw.min(
    vec3(MAX_TERMINAL_SCREEN_EMISSIVE, MAX_TERMINAL_SCREEN_EMISSIVE, MAX_TERMINAL_SCREEN_EMISSIVE),
  );

  const material = new THREE.MeshStandardNodeMaterial({
    roughness: 0.24,
    metalness: 0.12,
    depthWrite: true,
    depthTest: true,
  });
  material.name = options.name ?? 'world_ui_terminal_screen_mat';
  material.colorNode = baseRgb.mul(0.28);
  material.emissiveNode = emissiveClamped;

  let disposed = false;

  return {
    material,
    uTime,
    uIntensity,
    uFocus,
    uEntropy,
    uReducedMotion,
    update(params) {
      if (disposed) return;
      uTime.value = Number.isFinite(params.time) ? params.time : 0;
      uIntensity.value = Number.isFinite(params.intensity)
        ? Math.max(0.15, Math.min(1.75, params.intensity))
        : 0.75;
      uFocus.value = Number.isFinite(params.focus) ? Math.max(0, Math.min(1, params.focus)) : 0;
      uEntropy.value = Number.isFinite(params.entropy) ? Math.max(0, Math.min(1, params.entropy)) : 0;
      uReducedMotion.value = params.reducedMotion ? 1 : 0;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      material.dispose();
    },
  };
}
