import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { float, screenCoordinate } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { shows } from '../../../src/game/view/detail/crossfade';
import {
  applyDitherReveal,
  createRevealMaskNode,
  createRevealUniform,
} from '../../../src/game/view/level/ditherReveal';

function collectReachableNodes(root: unknown): Set<unknown> {
  const visited = new Set<unknown>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (!curr || typeof curr !== 'object' || visited.has(curr)) continue;
    visited.add(curr);
    // A replaced node hides behind a function.
    if (curr instanceof Map) for (const value of curr.values()) stack.push(value());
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

describe('ditherReveal — three/webgpu & three/tsl import hygiene', () => {
  test('imports strictly from three/webgpu and three/tsl with zero WebGL/GLSL artifacts', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/view/level/ditherReveal.ts'), 'utf8');
    const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);

    expect(imports.length).toBeGreaterThan(0);
    for (const spec of imports) {
      expect(spec === 'three/webgpu' || spec === 'three/tsl' || spec === '../detail/crossfade').toBe(true);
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

describe('createRevealMaskNode', () => {
  test('wires revealUniform and screenCoordinate into a valid TSL float mask node', () => {
    const reveal = createRevealUniform(0.5);
    const maskNode = createRevealMaskNode(reveal);
    const nodes = collectReachableNodes(maskNode);

    expect(nodes.has(reveal)).toBe(true);
    expect(nodes.has(screenCoordinate)).toBe(true);
  });

  test('reveals one pixel after the other: monotonic, nothing at 0, everything at 1', () => {
    let before = -1;
    for (let k = 0; k <= 16; k++) {
      let kept = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (shows(k / 16, x + 0.5, y + 0.5)) kept++;
      expect(kept).toBeGreaterThan(before);
      expect(Math.abs(kept / 1024 - k / 16)).toBeLessThan(0.04);
      before = kept;
    }
    expect(before).toBe(1024);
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

  test('preserves a pre-existing opacityNode by multiplying with the mask', () => {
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
