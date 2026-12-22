import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyGradeCpu, type RGB } from '../../src/engine/grade';
import { applyLook, createPipeline, type Pipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { GRADES } from '../../src/game/view/level/grades';

async function fixture(forceWebGL = true) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL });
  await renderer.init();
  renderer.setSize(96, 96);
  applyLook(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 2;
  const mat = new THREE.MeshBasicNodeMaterial();
  const geo = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(geo, mat));
  const target = forceWebGL ? null : new THREE.RenderTarget(96, 96);
  if (target) renderer.setOutputRenderTarget(target);
  const read = document.createElement('canvas');
  read.width = read.height = 96;
  const ctx = read.getContext('2d', { willReadFrequently: true });
  async function draw(p: Pipeline, rgb: RGB, x = 48) {
    mat.color.setRGB(...rgb);
    await new Promise(requestAnimationFrame);
    renderer.info.reset();
    p.render();
    if (target) return Array.from(await renderer.readRenderTargetPixelsAsync(target, x, x, 1, 1)).slice(0, 3);
    if (!ctx) throw Error('Readback unavailable');
    ctx.drawImage(canvas, 0, 0);
    return Array.from(ctx.getImageData(x, x, 1, 1).data.slice(0, 3));
  }
  return {
    renderer,
    scene,
    camera,
    draw,
    dispose() {
      target?.dispose();
      geo.dispose();
      mat.dispose();
      renderer.dispose();
    },
  };
}
test('mid grade is between bloom and vignette with the same draw count', async () => {
  const { renderer, scene, camera, draw, dispose } = await fixture();
  try {
    const graded = createPipeline(renderer, scene, camera, QUALITY.mid);
    const plain = createPipeline(renderer, scene, camera, { ...QUALITY.mid, grade: false });
    expect(graded.steps.filter((x) => x === 'grade')).toHaveLength(1);
    expect(graded.steps).toContain('bloom');
    expect(graded.steps.indexOf('grade')).toBeGreaterThan(graded.steps.indexOf('bloom'));
    expect(graded.steps.indexOf('grade')).toBeLessThan(graded.steps.indexOf('vignette'));
    expect(graded.steps.filter((x) => x !== 'grade')).toEqual(plain.steps);
    graded.controls.gradeTarget = GRADES.corroded_noir;
    await draw(graded, [1, 1, 1]);
    const count = renderer.info.render.drawCalls;
    expect(count).toBeGreaterThan(0);
    await draw(plain, [1, 1, 1]);
    expect(renderer.info.render.drawCalls).toBe(count);
  } finally {
    dispose();
  }
});
async function patches(forceWebGL: boolean) {
  const { renderer, scene, camera, draw, dispose } = await fixture(forceWebGL);
  expect(Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)).toBe(!forceWebGL);
  try {
    const pipeline = createPipeline(renderer, scene, camera, QUALITY.minimal);
    const plain = createPipeline(renderer, scene, camera, { ...QUALITY.minimal, grade: false });
    expect(pipeline.steps).toContain('grade');
    expect(pipeline.steps).not.toContain('bloom');
    for (const grade of [GRADES.corroded_noir, GRADES.amber_dew, GRADES.white_void]) {
      for (const level of [0.02, 0.18, 0.9]) {
        const rgb: RGB = [level, level, level];
        pipeline.controls.gradeTarget = grade;
        const actual = await draw(pipeline, rgb);
        const expected = await draw(plain, applyGradeCpu(rgb, grade));
        expect(Math.max(...expected)).toBeGreaterThan(0);
        expect(actual).toHaveLength(3);
        for (const [i, v] of actual.entries())
          expect(Math.abs(v - (expected[i] ?? Number.NaN))).toBeLessThanOrEqual(2);
      }
    }
  } finally {
    dispose();
  }
}
test('WebGL 2 post output matches CPU grading after the same ACES transform', () => patches(true));
if (import.meta.env.VITE_GRADE_WEBGPU === '1') {
  test('WebGPU post output matches CPU grading after the same ACES transform', () => patches(false));
}
test('switches grades without rebuilding the graph or linking a program', async () => {
  const { renderer, scene, camera, draw, dispose } = await fixture();
  try {
    const pipeline = createPipeline(renderer, scene, camera, QUALITY.mid);
    pipeline.controls.gradeTarget = GRADES.corroded_noir;
    await pipeline.warm();
    const rgb: RGB = [0.18, 0.18, 0.18];
    const before = await draw(pipeline, rgb);
    const count = renderer.info.memory.programs;
    const backend = renderer.backend as unknown as { createNodeBuilder: (...args: unknown[]) => unknown };
    const build = backend.createNodeBuilder.bind(backend);
    let builds = 0;
    backend.createNodeBuilder = (...args) => {
      builds++;
      return build(...args);
    };
    pipeline.controls.gradeTarget = GRADES.white_void;
    expect(await draw(pipeline, rgb)).not.toEqual(before);
    expect(builds).toBe(0);
    expect(renderer.info.memory.programs).toBe(count);
  } finally {
    dispose();
  }
});

test('linear corners lose the specified fraction of graded luminance', async () => {
  const { renderer, scene, camera, draw, dispose } = await fixture();
  try {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const pipeline = createPipeline(renderer, scene, camera, QUALITY.minimal);
    for (const grade of [GRADES.hub_bleach, GRADES.wet_room_finale]) {
      pipeline.controls.gradeTarget = grade;
      const rgb: RGB = [0.18, 0.18, 0.18];
      const center = await draw(pipeline, rgb);
      const corner = await draw(pipeline, rgb, 0);
      const total = (a: number[]) => a.reduce((x, y) => x + y, 0);
      expect(Math.abs(1 - total(corner) / total(center) - grade.vignette)).toBeLessThan(0.02);
    }
  } finally {
    dispose();
  }
});

test('debug atlas shows three graded patches for each of the 16 zones and 5 hubs', async () => {
  const { mountTilesetsTab, mountHubsTab } = await import('../../src/game/hud/debug/atlasTabs');
  for (const [mount, count] of [
    [mountTilesetsTab, 16],
    [mountHubsTab, 5],
  ] as const) {
    const { el } = mount({ log() {} });
    const groups = el.querySelectorAll('[title^="Grade on linear grey"]');
    expect(groups.length).toBe(count);
    for (const group of groups) {
      const colors = Array.from(
        group.querySelectorAll<HTMLElement>('.dbg-swatch'),
        (s) => s.style.backgroundColor,
      );
      expect(colors).toHaveLength(3);
      expect(new Set(colors).size).toBe(3);
    }
  }
});
