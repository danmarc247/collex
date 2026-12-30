/**
 * Contact shade belongs to the light of the surroundings: it darkens a corner, but never a lamp, a
 * glowing part or a place a lamp shines on. Measured in the finished picture of the post stack.
 */
import { vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { PIECE, pieceSurface } from '../../src/game/view/actors/pieceSurface';
import { fieldSurface } from '../../src/game/view/level/props/fieldSurface';

const W = 640;
const H = 360;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  applyLook(renderer);
  renderer.dithering = false;
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

const cameraAt = (x: number): THREE.PerspectiveCamera => {
  const camera = new THREE.PerspectiveCamera(35, W / H, 0.5, 60);
  camera.position.set(6 + x, 8, 9);
  camera.lookAt(x, 0.4, 0);
  camera.updateMatrixWorld();
  return camera;
};
const TUBE = new THREE.Vector3(-1.72, 0.7, -1.72);
const CORNER = new THREE.Vector3(-0.6, 0.02, -1.9);
const OPEN = new THREE.Vector3(1.6, 0, 1.6);

/** A floor and two walls that meet in a corner, with a glowing tube in it. */
function corner(light: THREE.Light): THREE.Scene {
  const scene = new THREE.Scene();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, glow = 0) => {
    const material = new THREE.MeshStandardNodeMaterial({ color: glow ? 0x000000 : 0x8a8a8a, roughness: 1 });
    if (glow) material.emissive.setRGB(0.1 * glow, 0.5 * glow, 0.48 * glow);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  box(8, 0.2, 8, 0, -0.1, 0);
  box(0.2, 3, 8, -2.1, 1.5, 0);
  box(8, 3, 0.2, 0, 1.5, -2.1);
  box(0.12, 1.4, 0.12, TUBE.x, TUBE.y, TUBE.z, 1);
  scene.add(light);
  return scene;
}
const sky = () => new THREE.HemisphereLight(0xffffff, 0xffffff, 2);
const sun = () => {
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 6, 4);
  return light;
};

type At = (p: THREE.Vector3) => readonly [number, number, number];
/** Mean colour of 5 by 5 pixels at a place of the scene, 0 to 255. `path`: x positions of the camera, a frame each. */
async function shoot(
  scene: THREE.Scene,
  ao: boolean,
  path: readonly number[] = [0, 0, 0],
  uses: readonly boolean[] = [],
): Promise<At> {
  const camera = cameraAt(path[0] ?? 0);
  const pipeline = createPipeline(renderer, scene, camera, { bloom: false, grade: false, ao });
  for (const [i, x] of path.entries()) {
    pipeline.useContactShade?.(uses[i] ?? true);
    camera.position.x = 6 + x;
    camera.updateMatrixWorld();
    await new Promise(requestAnimationFrame);
    pipeline.render();
  }
  const copy = document.createElement('canvas');
  copy.width = W;
  copy.height = H;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  pipeline.dispose();
  return (p) => {
    const s = p.clone().project(camera);
    const px = g.getImageData(
      Math.round((s.x / 2 + 0.5) * W) - 2,
      Math.round((0.5 - s.y / 2) * H) - 2,
      5,
      5,
    ).data;
    const mean = (k: number) => {
      let sum = 0;
      for (let i = k; i < px.length; i += 4) sum += px[i] ?? 0;
      return sum / 25;
    };
    return [mean(0), mean(1), mean(2)];
  };
}
const green = (c: readonly [number, number, number]) => c[1];

// Scenario: Neon in a corner
test('a glowing tube in a shaded corner is as bright with contact shade as without', async () => {
  const off = await shoot(corner(sky()), false);
  const on = await shoot(corner(sky()), true);
  expect(green(off(TUBE))).toBeGreaterThan(90);
  for (const k of [0, 1, 2])
    expect(Math.abs((on(TUBE)[k] ?? 0) - (off(TUBE)[k] ?? 0))).toBeLessThanOrEqual(1);
  // The corner itself is shaded, the open floor hardly.
  expect(green(on(CORNER))).toBeLessThan(green(off(CORNER)) * 0.88);
  expect(green(on(OPEN))).toBeGreaterThan(green(off(OPEN)) * 0.96);
});

test('light that a lamp throws into the corner is not weakened', async () => {
  const off = await shoot(corner(sun()), false);
  const on = await shoot(corner(sun()), true);
  expect(green(off(CORNER))).toBeGreaterThan(30);
  for (const place of [CORNER, OPEN])
    expect(Math.abs(green(on(place)) - green(off(place)))).toBeLessThanOrEqual(1);
});

test('the shade stays on its place while the camera moves', async () => {
  const still = await shoot(corner(sky()), true, [0.6, 0.6, 0.6]);
  // 0.2 m a frame is 12 m/s, faster than anybody runs.
  const moving = await shoot(corner(sky()), true, [0, 0.2, 0.4, 0.6]);
  for (const place of [CORNER, OPEN]) {
    expect(Math.abs(green(moving(place)) - green(still(place)))).toBeLessThanOrEqual(4);
  }
});

test('metal reflects ambient light on dark floors and stays nearly black without it', async () => {
  const makeFieldSphere = () => {
    const geo = new THREE.SphereGeometry(1.1, 32, 16);
    const n = geo.attributes.position?.count ?? 0;
    const colors = new Float32Array(n * 3).fill(0.55);
    const pbr = new Float32Array(n * 2);
    const em = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pbr[i * 2] = 0.22;
      pbr[i * 2 + 1] = 1;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 2));
    geo.setAttribute('aEmissive', new THREE.BufferAttribute(em, 3));
    const mesh = new THREE.Mesh(geo, fieldSurface('test-metal'));
    mesh.position.set(0, 1.1, 0);
    return mesh;
  };
  const makePieceSphere = () => {
    const geo = new THREE.SphereGeometry(1.1, 32, 16);
    const n = geo.attributes.position?.count ?? 0;
    const colors = new Float32Array(n * 3).fill(0.55);
    const finish = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      finish[i * 3] = 0.22;
      finish[i * 3 + 1] = 1;
      finish[i * 3 + 2] = 0;
    }
    geo.setAttribute(PIECE.color, new THREE.BufferAttribute(colors, 3));
    geo.setAttribute(PIECE.finish, new THREE.BufferAttribute(finish, 3));
    const mat = new THREE.MeshStandardNodeMaterial();
    const s = pieceSurface(mat, vec3(1, 1, 1));
    mat.colorNode = s.color;
    mat.emissiveNode = s.light;
    mat.roughnessNode = s.roughness;
    mat.metalnessNode = s.metalness;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(2.4, 1.1, 0);
    return mesh;
  };
  const stage = (lit: boolean) => {
    const s = new THREE.Scene();
    s.add(makeFieldSphere(), makePieceSphere());
    if (lit) s.add(new THREE.HemisphereLight(0xc8d4e4, 0x10141a, 0.62));
    return s;
  };
  const FIELD_AT = new THREE.Vector3(0, 1.6, 0);
  const PIECE_AT = new THREE.Vector3(2.4, 1.6, 0);
  const dark = await shoot(stage(false), false, [0]);
  const lit = await shoot(stage(true), false, [0]);
  console.info('METAL_PROBE', {
    fieldDark: dark(FIELD_AT),
    fieldLit: lit(FIELD_AT),
    pieceDark: dark(PIECE_AT),
    pieceLit: lit(PIECE_AT),
  });
  // Without light, metal keeps only a faint cold sheen; the light of the room does the rest.
  expect(Math.max(...dark(FIELD_AT))).toBeLessThan(18);
  expect(green(lit(FIELD_AT))).toBeGreaterThan(green(dark(FIELD_AT)) * 3);
  // With only the noir hemisphere fill (0.62), r188 specular ambient light visibly lights metal.
  expect(green(lit(FIELD_AT))).toBeGreaterThan(25);
  expect(green(lit(PIECE_AT))).toBeGreaterThan(25);
});

// Scenario: Contact shade by place
test('a place can go without the shade and get it back, with the same picture as before', async () => {
  const still = [0, 0, 0, 0, 0, 0];
  const never = await shoot(corner(sky()), false);
  const off = await shoot(corner(sky()), true, still, [true, true, true, false, false, false]);
  const back = await shoot(corner(sky()), true, still, [false, false, false, true, true, true]);
  const on = await shoot(corner(sky()), true, still);
  expect(Math.abs(green(off(CORNER)) - green(never(CORNER)))).toBeLessThanOrEqual(1);
  expect(Math.abs(green(back(CORNER)) - green(on(CORNER)))).toBeLessThanOrEqual(1);
});
