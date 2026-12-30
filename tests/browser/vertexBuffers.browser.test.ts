/**
 * WebGPU refuses a drawing with more than eight vertex buffers, and WebGL 2, on which the tests run, does not.
 * So every person, enemy and hero is drawn once here and its buffers are counted.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createReviewFigure } from '../../src/game/view/actorReview/figure';
import { REVIEW_MODELS } from '../../src/game/view/actorReview/registry';

/** What WebGPU promises on every card (`maxVertexBuffers`). */
const MOST = 8;

interface Drawn {
  readonly object: THREE.Object3D;
  readonly material: THREE.Material;
  getVertexBuffers(): readonly unknown[];
}

let renderer: THREE.WebGPURenderer;
const drawn = new Map<string, number>();
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true, antialias: false });
  await renderer.init();
  renderer.setSize(64, 64, false);
  const backend = renderer.backend as unknown as { draw(one: Drawn, info: unknown): void };
  const draw = backend.draw.bind(backend);
  backend.draw = (one, info) => {
    drawn.set(`${one.object.name} (${one.material.name})`, one.getVertexBuffers().length);
    draw(one, info);
  };
});
afterAll(() => renderer.dispose());

test.each(REVIEW_MODELS.map((m) => [m.id, m] as const))(
  '%s fits into eight vertex buffers',
  async (_, model) => {
    const figure = await createReviewFigure(model);
    const scene = new THREE.Scene();
    scene.add(figure.root, new THREE.HemisphereLight());
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    camera.position.set(0, 6, 12);
    camera.lookAt(0, 1, 0);
    figure.update(1 / 60);
    // Outside of the picture nothing would be drawn, and so nothing counted.
    figure.root.traverse((o) => {
      o.frustumCulled = false;
    });
    await renderer.compileAsync(scene, camera);
    await new Promise(requestAnimationFrame);
    drawn.clear();
    renderer.render(scene, camera);
    expect(drawn.size).toBeGreaterThan(0);
    expect([...drawn].filter(([, buffers]) => buffers > MOST)).toEqual([]);
    figure.dispose();
  },
);
