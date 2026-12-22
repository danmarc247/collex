import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { MARKER_EDGE } from '../../../src/game/view/fx/markerEdge';
import { createAnimatedMeshLine } from '../../../src/game/view/fx/meshLines';

describe('createAnimatedMeshLine', () => {
  test('constructs a WebGPU Line2 + LineGeometry + Line2NodeMaterial with dashed defaults and computed distances', () => {
    const ml = createAnimatedMeshLine([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(3, 0, 0),
      new THREE.Vector3(3, 4, 0),
    ]);

    expect((ml.line as unknown as { isLine2?: boolean }).isLine2).toBe(true);
    expect((ml.geometry as unknown as { isLineGeometry?: boolean }).isLineGeometry).toBe(true);
    expect(ml.material.isLine2NodeMaterial).toBe(true);
    expect(ml.material.dashed).toBe(true);
    expect(ml.material.worldUnits).toBe(false);
    expect(ml.material.linewidth).toBe(1.5);
    expect(ml.material.dashSize).toBe(0.35);
    expect(ml.material.gapSize).toBe(0.18);
    expect(ml.material.color.getHex()).toBe(0xffffff);
    expect(ml.material.offsetNode).toBe(ml.uniforms.dashOffset);
    expect(ml.material.maskNode).not.toBeNull();
    expect(ml.material.colorNode).not.toBeNull();

    expect(ml.geometry.getAttribute('instanceDistanceStart')).toBeDefined();
    expect(ml.geometry.getAttribute('instanceDistanceEnd')).toBeDefined();
    expect(ml.totalLength).toBeCloseTo(7, 5);
    expect(ml.uniforms.totalLength.value).toBeCloseTo(7, 5);
    expect(ml.uniforms.progress.value).toBe(1);
    expect(ml.disposed).toBe(false);

    ml.dispose();
  });

  test('supports tuple points, flat Float32Array, worldUnits, custom dash settings, and vertexColors', () => {
    const fromTuples = createAnimatedMeshLine(
      [
        [0, 0, 0],
        [2, 0, 0],
      ],
      {
        color: 0x66ccff,
        linewidth: 0.08,
        worldUnits: true,
        dashScale: 2,
        dashSize: 0.5,
        gapSize: 0.25,
        opacity: 0.85,
        transparent: true,
        progress: 0.5,
        resolution: [1920, 1080],
        vertexColors: [1, 1, 1, 0.2, 0.6, 1],
        name: 'telemetry-filament',
      },
    );

    expect(fromTuples.line.name).toBe('telemetry-filament');
    expect(fromTuples.material.worldUnits).toBe(true);
    // With its dark line on both sides.
    expect(fromTuples.material.linewidth).toBeCloseTo(0.08 + MARKER_EDGE.beside * 2, 5);
    expect(fromTuples.material.scale).toBe(2);
    expect(fromTuples.material.dashSize).toBe(0.5);
    expect(fromTuples.material.gapSize).toBe(0.25);
    expect(fromTuples.material.opacity).toBe(0.85);
    expect(fromTuples.material.transparent).toBe(true);
    expect(fromTuples.material.depthWrite).toBe(false);
    expect(fromTuples.material.vertexColors).toBe(true);
    expect(fromTuples.material.color.getHex()).toBe(0x66ccff);
    expect(fromTuples.uniforms.progress.value).toBe(0.5);
    expect(fromTuples.resolution.x).toBe(1920);
    expect(fromTuples.resolution.y).toBe(1080);
    expect(fromTuples.geometry.getAttribute('instanceColorStart')).toBeDefined();
    expect(fromTuples.totalLength).toBeCloseTo(2, 5);
    fromTuples.dispose();

    const fromFloat = createAnimatedMeshLine(new Float32Array([0, 0, 0, 0, 5, 0]));
    expect(fromFloat.totalLength).toBeCloseTo(5, 5);
    fromFloat.dispose();
  });

  test('throws RangeError for fewer than 2 vertices or malformed point buffers', () => {
    expect(() => createAnimatedMeshLine([])).toThrow(RangeError);
    expect(() => createAnimatedMeshLine([new THREE.Vector3(0, 0, 0)])).toThrow(RangeError);
    expect(() => createAnimatedMeshLine(new Float32Array([0, 1, 2]))).toThrow(RangeError);
    expect(() => createAnimatedMeshLine([0, 1, 2, 3, 4])).toThrow(RangeError);
  });

  test('update(time) progresses dashOffset and time deterministically without triggering material recompiles', () => {
    const ml = createAnimatedMeshLine(
      [
        [0, 0, 0],
        [10, 0, 0],
      ],
      {
        dashOffset: 0.25,
        dashSpeed: 1.5,
        pulseAmplitude: 0.2,
      },
    );

    const needsUpdateSpy = vi.fn();
    Object.defineProperty(ml.material, 'needsUpdate', {
      set: needsUpdateSpy,
      get: () => false,
    });

    ml.update(0);
    expect(ml.uniforms.time.value).toBe(0);
    expect(ml.uniforms.dashOffset.value).toBeCloseTo(0.25, 6);
    expect(ml.material.dashOffset).toBeCloseTo(0.25, 6);

    ml.update(1);
    expect(ml.uniforms.time.value).toBe(1);
    expect(ml.uniforms.dashOffset.value).toBeCloseTo(1.75, 6);
    expect(ml.material.dashOffset).toBeCloseTo(1.75, 6);

    ml.update(2.5);
    expect(ml.uniforms.time.value).toBe(2.5);
    expect(ml.uniforms.dashOffset.value).toBeCloseTo(4.0, 6);
    expect(ml.material.dashOffset).toBeCloseTo(4.0, 6);

    expect(needsUpdateSpy).not.toHaveBeenCalled();

    ml.dispose();
  });

  test('setProgress, setColor, and setPoints update uniforms, color, and polyline length', () => {
    const ml = createAnimatedMeshLine([
      [0, 0, 0],
      [1, 0, 0],
    ]);

    ml.setProgress(-0.4);
    expect(ml.uniforms.progress.value).toBe(0);
    ml.setProgress(0.65);
    expect(ml.uniforms.progress.value).toBe(0.65);
    ml.setProgress(2.5);
    expect(ml.uniforms.progress.value).toBe(1);

    ml.setColor(0xff3366);
    expect(ml.material.color.getHex()).toBe(0xff3366);

    ml.setPoints([
      [0, 0, 0],
      [0, 6, 0],
      [8, 6, 0],
    ]);
    expect(ml.totalLength).toBeCloseTo(14, 5);
    expect(ml.uniforms.totalLength.value).toBeCloseTo(14, 5);

    ml.dispose();
  });

  test('resize(w, h) updates resolution and internal Line2 resolution vector', () => {
    const ml = createAnimatedMeshLine([
      [0, 0, 0],
      [1, 1, 0],
    ]);

    ml.resize(1280, 720);
    expect(ml.resolution.x).toBe(1280);
    expect(ml.resolution.y).toBe(720);
    const internalRes = (ml.line as unknown as { _resolution?: THREE.Vector2 })._resolution;
    expect(internalRes?.x).toBe(1280);
    expect(internalRes?.y).toBe(720);

    ml.resize(-10, Number.NaN);
    expect(ml.resolution.x).toBe(0);
    expect(ml.resolution.y).toBe(0);

    ml.dispose();
  });

  test('dispose() detaches from scene, disposes geometry and material once, and turns methods into no-ops', () => {
    const scene = new THREE.Scene();
    const ml = createAnimatedMeshLine([
      [0, 0, 0],
      [0, 0, 4],
    ]);
    scene.add(ml.line);
    expect(scene.children).toContain(ml.line);

    const geoDispose = vi.spyOn(ml.geometry, 'dispose');
    const matDispose = vi.spyOn(ml.material, 'dispose');

    ml.dispose();
    expect(ml.disposed).toBe(true);
    expect(scene.children).not.toContain(ml.line);
    expect(geoDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);

    // Idempotent second dispose and safe post-dispose calls
    ml.dispose();
    ml.update(10);
    ml.resize(800, 600);
    ml.setProgress(0.2);
    ml.setColor(0x000000);
    expect(geoDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);
    expect(ml.uniforms.time.value).toBe(0);
  });
});
