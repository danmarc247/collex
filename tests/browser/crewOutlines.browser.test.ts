/** openspec: art-direction-overhaul, outpost-operators. The walking crew as the game camera sees it. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createCameraRig } from '../../src/game/camera';
import { createReviewFigure } from '../../src/game/view/actorReview/figure';
import { REVIEW_MODELS } from '../../src/game/view/actorReview/registry';

const SIZE = 256;
const YAWS = [0.5, 2.1, 3.7, 5.2];

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true, antialias: false });
  await renderer.init();
  renderer.setSize(SIZE, SIZE, false);
});
afterAll(() => renderer.dispose());

/** The game camera on one figure, enlarged around it. */
function closeCamera(): THREE.PerspectiveCamera {
  const rig = createCameraRig(16 / 9, { testMode: true });
  rig.snap(0, 0);
  const camera = rig.camera as THREE.PerspectiveCamera;
  const [w, h] = [16 * 130, 9 * 130];
  camera.setViewOffset(w, h, w / 2 - SIZE / 2, h / 2 - SIZE * 0.6, SIZE, SIZE);
  camera.updateProjectionMatrix();
  rig.dispose();
  return camera;
}

/** One byte per pixel: is it the figure? */
function maskNow(): Uint8Array {
  const flat = document.createElement('canvas');
  flat.width = flat.height = SIZE;
  const g = flat.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.drawImage(renderer.domElement as HTMLCanvasElement, 0, 0);
  const { data } = g.getImageData(0, 0, SIZE, SIZE);
  return Uint8Array.from({ length: SIZE * SIZE }, (_, i) =>
    (data[i * 4] ?? 0) > 200 && (data[i * 4 + 1] ?? 0) < 60 && (data[i * 4 + 2] ?? 0) > 200 ? 0 : 1,
  );
}

// Scenario: Crew told apart from above
test('Crew told apart from above: no two of the six share an outline', async () => {
  const camera = closeCamera();
  const seen = new Map<string, Uint8Array[]>();
  for (const model of REVIEW_MODELS.filter((m) => m.body.type === 'crew')) {
    const figure = await createReviewFigure(model);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xff00ff);
    const turn = new THREE.Group();
    turn.add(figure.root);
    scene.add(turn, new THREE.HemisphereLight());
    figure.play('idle');
    const masks: Uint8Array[] = [];
    for (const yaw of YAWS) {
      turn.rotation.y = yaw;
      figure.update(1 / 60);
      await renderer.compileAsync(scene, camera);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      const mask = maskNow();
      expect(
        mask.reduce((sum, v) => sum + v, 0),
        `${model.id} is in the picture`,
      ).toBeGreaterThan(900);
      masks.push(mask);
    }
    figure.dispose();
    seen.set(model.id, masks);
  }
  const all = [...seen];
  expect(all).toHaveLength(6);
  const rows = all.flatMap(([a, p], i) =>
    all.slice(i + 1).map(([b, q]) => {
      const shares = YAWS.map((_, k) => {
        let both = 0;
        let any = 0;
        p[k]?.forEach((v, n) => {
          const w = q[k]?.[n] ?? 0;
          both += v & w;
          any += v | w;
        });
        return 1 - both / any;
      });
      return { pair: `${a} / ${b}`, shares };
    }),
  );
  const text = rows.map((r) => `${r.pair}: ${r.shares.map((s) => s.toFixed(2)).join(' ')}`).join('\n');
  console.info(text);
  expect(Math.min(...rows.flatMap((r) => r.shares)), text).toBeGreaterThanOrEqual(0.25);
});
