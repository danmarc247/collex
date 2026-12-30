/** What the game uses of the simplifier that ships with three.js; `@types/three` does not describe it. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    readonly supported: boolean;
    readonly ready: Promise<void>;
    /** Returns the new index and how far the shape moved, as a share of its size. */
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      positionStride: number,
      attributes: Float32Array,
      attributeStride: number,
      weights: readonly number[],
      locked: Uint8Array | null,
      targetIndexCount: number,
      targetError: number,
      flags?: readonly ('LockBorder' | 'Sparse' | 'ErrorAbsolute' | 'Prune' | 'Permissive')[],
    ): [Uint32Array, number];
  };
}
