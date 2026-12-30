/**
 * Reusable screen-door reveal for opaque `MeshStandardNodeMaterial` meshes. It shares its pattern with the
 * crossfade of detail levels (`detail/crossfade.ts`): a thing that is revealed while it changes its detail
 * shows every pixel at most once.
 *
 * Keeps `transparent = false` with `alphaTest = 0.5` so revealing props,
 * chunks, and architectural elements write depth cleanly without transparent
 * sorting artifacts on either WebGPU or WebGL 2.
 */
import { float, select, uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { crossfadeMask } from '../detail/crossfade';

function clampReveal(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Creates a `[0, 1]` reveal uniform (`0 = fully hidden`, `1 = fully opaque`). */
export function createRevealUniform(initial = 0): THREE.UniformNode<'float'> {
  return uniform(clampReveal(initial));
}

/** `1` = keep, `0` = discard, after `revealUniform` (`0..1`), by the pattern of the detail levels. */
export const createRevealMaskNode = (revealUniform: THREE.Node<'float'>): THREE.Node<'float'> =>
  select(crossfadeMask(revealUniform), float(1), float(0)) as unknown as THREE.Node<'float'>;

export interface DitherRevealController {
  uniform: THREE.UniformNode<'float'>;
  setReveal: (v: number, reducedMotion?: boolean) => void;
}

export interface DitherRevealOptions {
  /**
   * When true, materials that start opaque (`initialReveal >= 1`) or finish revealing restore
   * `alphaTest = 0` and drop the mask so hardware Early-Z and solid depth-only
   * shadow passes remain enabled throughout gameplay.
   */
  readonly solidWhenComplete?: boolean;
}

/**
 * Attaches a screen-door reveal `opacityNode` and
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
    const maskNode = createRevealMaskNode(revealUniform);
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
