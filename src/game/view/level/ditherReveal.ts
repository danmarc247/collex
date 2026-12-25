/**
 * Reusable TSL 4x4 Bayer screen-space ordered dither reveal for opaque
 * `MeshStandardNodeMaterial` meshes.
 *
 * Keeps `transparent = false` with `alphaTest = 0.5` so revealing props,
 * chunks, and architectural elements write depth cleanly without transparent
 * sorting artifacts on either WebGPU or WebGL 2.
 */
import { float, floor, mod, screenCoordinate, step, sub, uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';

function clampReveal(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Creates a `[0, 1]` reveal uniform (`0 = fully hidden`, `1 = fully opaque`). */
export function createRevealUniform(initial = 0): THREE.UniformNode<'float'> {
  return uniform(clampReveal(initial));
}

/**
 * Builds a screen-space 4x4 Bayer ordered dither mask node (`0` = discard,
 * `1` = keep) driven by `revealUniform` (`0..1`) against thresholds `0..15 / 16`.
 */
export function createBayerDitherMaskNode(revealUniform: THREE.Node<'float'>): THREE.Node<'float'> {
  const px = mod(floor(screenCoordinate.x), float(4));
  const py = mod(floor(screenCoordinate.y), float(4));

  // Decompose 2-bit tile coordinates (0..3) into high bit (0|1) and low bit (0|1).
  const x1 = step(float(1.5), px);
  const y1 = step(float(1.5), py);
  const x0 = sub(px, x1.mul(2));
  const y0 = sub(py, y1.mul(2));

  // 2x2 Bayer kernel B2(u, v) = 2 * |u - v| + v maps {0, 1}^2 -> {0, 2, 3, 1}.
  const b2Low = sub(x0, y0).abs().mul(2).add(y0);
  const b2High = sub(x1, y1).abs().mul(2).add(y1);

  // 4x4 Bayer index in {0..15}, normalized to threshold in [0, 15/16].
  const bayerIndex = b2Low.mul(4).add(b2High);
  const threshold = bayerIndex.div(16);

  // 1 - step(reveal, threshold): keeps pixels strictly with threshold < reveal.
  // Guarantees mask = 0 everywhere at reveal = 0 and mask = 1 everywhere at reveal = 1.
  return sub(float(1), step(revealUniform, threshold));
}

export interface DitherRevealController {
  uniform: THREE.UniformNode<'float'>;
  setReveal: (v: number, reducedMotion?: boolean) => void;
}

export interface DitherRevealOptions {
  /**
   * When true, materials that start opaque (`initialReveal >= 1`) or finish revealing restore
   * `alphaTest = 0` and drop the Bayer dither mask so hardware Early-Z and solid depth-only
   * shadow passes remain enabled throughout gameplay.
   */
  readonly solidWhenComplete?: boolean;
}

/**
 * Attaches a 4x4 Bayer screen-space dither reveal `opacityNode` and
 * `alphaTest = 0.5` to an opaque `MeshStandardNodeMaterial`.
 */
export function applyDitherReveal(
  material: THREE.MeshStandardNodeMaterial,
  initialReveal = 0,
  options?: DitherRevealOptions,
): DitherRevealController {
  const revealUniform = createRevealUniform(initialReveal);
  const prevOpacity = material.opacityNode as THREE.Node<'float'> | null;
  const solidWhenComplete = options?.solidWhenComplete === true;
  let solidified = false;

  const restoreSolid = (): void => {
    if (solidified) return;
    solidified = true;
    material.opacityNode = prevOpacity ? float(prevOpacity).mul(revealUniform) : revealUniform;
    material.alphaTest = 0;
    material.transparent = false;
    material.needsUpdate = true;
  };

  if (solidWhenComplete && revealUniform.value >= 1) {
    restoreSolid();
  } else {
    const maskNode = createBayerDitherMaskNode(revealUniform);
    material.opacityNode = prevOpacity ? float(prevOpacity).mul(maskNode) : maskNode;
    material.alphaTest = 0.5;
    material.transparent = false;
    material.needsUpdate = true;
  }

  return {
    uniform: revealUniform,
    setReveal(v: number, reducedMotion = false): void {
      const clamped = clampReveal(v);
      const next = reducedMotion && clamped > 0 ? 1 : clamped;
      revealUniform.value = next;
      if (solidWhenComplete && next >= 1) restoreSolid();
    },
  };
}
