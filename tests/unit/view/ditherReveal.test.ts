import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { float, screenCoordinate } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  applyDitherReveal,
  createBayerDitherMaskNode,
  createRevealUniform,
} from '../../../src/game/view/level/ditherReveal';

const EXPECTED_BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

function collectReachableNodes(root: unknown): Set<unknown> {
  const visited = new Set<unknown>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (!curr || typeof curr !== 'object' || visited.has(curr)) continue;
    visited.add(curr);
    for (const value of Object.values(curr)) {
      if (value && typeof value === 'object') {
        if (Array.isArray(value)) {
          for (let i = 0; i < value.length; i++) stack.push(value[i]);
        } else {
          stack.push(value);
        }
      }
    }
  }
  return visited;
}

/** Pure JS reference matching the exact TSL math in `createBayerDitherMaskNode`. */
function evalBayerThreshold(coordX: number, coordY: number): number {
  const px = Math.floor(coordX) % 4;
  const py = Math.floor(coordY) % 4;
  const x1 = px >= 1.5 ? 1 : 0;
  const y1 = py >= 1.5 ? 1 : 0;
  const x0 = px - x1 * 2;
  const y0 = py - y1 * 2;
  const b2Low = Math.abs(x0 - y0) * 2 + y0;
  const b2High = Math.abs(x1 - y1) * 2 + y1;
  return (b2Low * 4 + b2High) / 16;
}

function evalBayerMask(coordX: number, coordY: number, reveal: number): number {
  const threshold = evalBayerThreshold(coordX, coordY);
  const stepVal = threshold >= reveal ? 1 : 0;
  return 1 - stepVal;
}

describe('ditherReveal — three/webgpu & three/tsl import hygiene', () => {
  test('imports strictly from three/webgpu and three/tsl with zero WebGL/GLSL artifacts', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/view/level/ditherReveal.ts'), 'utf8');
    const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);

    expect(imports.length).toBeGreaterThan(0);
    for (const spec of imports) {
      expect(spec === 'three/webgpu' || spec === 'three/tsl').toBe(true);
    }
    expect(imports).not.toContain('three');
    expect(source).not.toMatch(
      /WebGLRenderer|ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer|gl_FragCoord|void\s+main/,
    );
  });
});

describe('createRevealUniform', () => {
  test('defaults to 0 and clamps initial values to [0, 1]', () => {
    const uDefault = createRevealUniform();
    expect(uDefault.isUniformNode).toBe(true);
    expect(uDefault.value).toBe(0);

    const uMid = createRevealUniform(0.45);
    expect(uMid.value).toBeCloseTo(0.45, 6);

    const uFull = createRevealUniform(1);
    expect(uFull.value).toBe(1);

    expect(createRevealUniform(-0.25).value).toBe(0);
    expect(createRevealUniform(2.5).value).toBe(1);
    expect(createRevealUniform(Number.NaN).value).toBe(0);
  });
});

describe('createBayerDitherMaskNode', () => {
  test('wires revealUniform and screenCoordinate into a valid TSL float mask node', () => {
    const reveal = createRevealUniform(0.5);
    const maskNode = createBayerDitherMaskNode(reveal);
    const nodes = collectReachableNodes(maskNode);

    expect(nodes.has(reveal)).toBe(true);
    expect(nodes.has(screenCoordinate)).toBe(true);
  });

  test('4x4 Bayer formula reproduces canonical 0..15 / 16 thresholds and monotonic dissolve steps', () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const expected = (EXPECTED_BAYER_4X4[y % 4]?.[x % 4] ?? 0) / 16;
        expect(evalBayerThreshold(x + 0.5, y + 0.5)).toBe(expected);
      }
    }

    // Check monotonic pixel survival across all 17 steps (0/16 .. 16/16).
    for (let k = 0; k <= 16; k++) {
      const reveal = k / 16;
      let kept = 0;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const m = evalBayerMask(x + 0.5, y + 0.5, reveal);
          expect(m === 0 || m === 1).toBe(true);
          if (m > 0.5) kept += 1;
        }
      }
      expect(kept).toBe(k);
    }
  });
});

describe('applyDitherReveal', () => {
  test('attaches opacityNode and alphaTest = 0.5 while keeping MeshStandardNodeMaterial opaque', () => {
    const material = new THREE.MeshStandardNodeMaterial();
    const { uniform, setReveal } = applyDitherReveal(material, 0.25);

    expect(uniform.isUniformNode).toBe(true);
    expect(uniform.value).toBe(0.25);
    expect(material.alphaTest).toBe(0.5);
    expect(material.transparent).toBe(false);
    expect(material.opacityNode).not.toBeNull();

    const nodes = collectReachableNodes(material.opacityNode);
    expect(nodes.has(uniform)).toBe(true);
    expect(nodes.has(screenCoordinate)).toBe(true);

    // Clamp to [0, 1] when reducedMotion is false.
    setReveal(-0.5);
    expect(uniform.value).toBe(0);
    setReveal(0.6);
    expect(uniform.value).toBeCloseTo(0.6, 6);
    setReveal(1.8);
    expect(uniform.value).toBe(1);
    setReveal(Number.NaN);
    expect(uniform.value).toBe(0);
    setReveal(Number.POSITIVE_INFINITY);
    expect(uniform.value).toBe(0);

    // Snap > 0 to 1 when reducedMotion is true, while keeping <= 0 at 0.
    setReveal(0, true);
    expect(uniform.value).toBe(0);
    setReveal(-0.2, true);
    expect(uniform.value).toBe(0);
    setReveal(0.01, true);
    expect(uniform.value).toBe(1);
    setReveal(0.5, true);
    expect(uniform.value).toBe(1);

    material.dispose();
  });

  test('preserves a pre-existing opacityNode by multiplying with the Bayer dither mask', () => {
    const material = new THREE.MeshStandardNodeMaterial();
    const baseOpacity = float(0.8);
    material.opacityNode = baseOpacity;

    const { uniform } = applyDitherReveal(material, 1);
    const nodes = collectReachableNodes(material.opacityNode);

    expect(nodes.has(baseOpacity)).toBe(true);
    expect(nodes.has(uniform)).toBe(true);
    expect(nodes.has(screenCoordinate)).toBe(true);
    expect(material.alphaTest).toBe(0.5);
    expect(material.transparent).toBe(false);

    material.dispose();
  });
});
