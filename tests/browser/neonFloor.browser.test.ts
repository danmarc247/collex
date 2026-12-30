/**
 * Spec surface-harmony, measured in the finished picture: an attack marker reads in the light of every lamp
 * of every Zone, a lamp colours the floor in its own hue, and props darken the floor they stand on.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { LOOK } from '../../src/engine/look';
import { DECAL, DecalBatch, decalSpec } from '../../src/game/view/fx/decals';
import { TELEGRAPH } from '../../src/game/view/fx/fx-tuning';
import { createFloorMask } from '../../src/game/view/level/floor/floorMask';
import { createGroundContact, footprintOf } from '../../src/game/view/level/harmony/groundContact';
import { ZONE_PALETTES, type ZonePalette } from '../../src/game/view/level/harmony/zonePalettes';
import { createGlowDecals } from '../../src/game/view/level/lights/glowDecals';
import { LightPool } from '../../src/game/view/level/lights/lightPool';
import { TILESET_IDS } from '../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { type Level, type LevelLight, Tile } from '../../src/sim/level';

const SIZE = 320;
/** Pixels per metre; the play camera shows about as many. */
const SCALE = 40;
/** A hall of floor without walls. The marker and the lamp are in the middle of it. */
const SIDE = 24;
const MID = { x: 20, z: 18 };
const LAMP: LevelLight = {
  kind: 'sign',
  x: MID.x,
  y: 2.4,
  z: MID.z,
  rot: 0,
  color: 0xffffff,
  intensity: 2.2,
  radius: 7,
} as LevelLight;

let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
const half = SIZE / 2 / SCALE;
const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
camera.position.set(MID.x, 20, MID.z);
camera.up.set(0, 0, -1);
camera.lookAt(MID.x, 0, MID.z);

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

type Rgb = [number, number, number];
/** Linear colour of the picture at a place on the floor, in metres from the middle. */
async function shoot(scene: THREE.Scene): Promise<(x: number, z: number) => Rgb> {
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = SIZE;
  copy.height = SIZE;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  const px = g.getImageData(0, 0, SIZE, SIZE).data;
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return (x, z) => {
    const i = (Math.round(SIZE / 2 + z * SCALE) * SIZE + Math.round(SIZE / 2 + x * SCALE)) * 4;
    return [0, 1, 2].map((k) => lin((px[i + k] ?? 0) / 255)) as Rgb;
  };
}
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The floor of a Zone under one lamp: its key light, the real light of the lamp and its pool on the floor. */
function litFloor(palette: ZonePalette, hue: number) {
  const scene = new THREE.Scene();
  const level = {
    w: SIDE,
    h: SIDE,
    tiles: new Uint8Array(SIDE * SIDE).fill(Tile.FLOOR),
    surface: new Uint8Array(SIDE * SIDE),
    seed: 7,
    props: [],
    lights: [{ ...LAMP, color: hue }],
  } as unknown as Level;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardNodeMaterial({ color: palette.pale ? 0xe4e3df : 0x24272c, roughness: 0.8 }),
  );
  ground.rotateX(-Math.PI / 2);
  ground.position.set(MID.x, 0, MID.z);
  scene.add(ground, new THREE.HemisphereLight(0xffffff, 0xffffff, palette.pale ? 2.6 : 0.6));
  const levels = new Float32Array([1]);
  const pool = new LightPool(level, 1, scene, palette.pale ? 0.34 : 1);
  pool.update(levels, MID.x, MID.z, 1);
  const mask = createFloorMask(level);
  const glow = createGlowDecals(level, mask, createLevelUniforms(), false, false, palette.pale);
  glow.update(levels, pool.weights);
  scene.add(...glow.meshes);
  return {
    scene,
    glow,
    pool,
    dispose() {
      glow.dispose();
      pool.dispose();
      mask.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
    },
  };
}

// Scenario: Warning on a neon floor
test.each(TILESET_IDS)('%s: an attack marker stands out 3 to 1 in the light of its lamps', async (id) => {
  const palette = ZONE_PALETTES[id];
  const batch = new DecalBatch(4, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
  for (const hue of [palette.light, palette.accent]) {
    const floor = litFloor(palette, hue);
    floor.scene.add(batch.mesh);
    batch.begin();
    batch.end();
    const bare = await shoot(floor.scene);
    batch.begin();
    batch.push({
      ...decalSpec(),
      x: MID.x,
      z: MID.z,
      y: 0.035,
      // The faintest moment of a marker: it has just appeared.
      alpha: TELEGRAPH.alpha * 0.75,
      fill: 0,
      stripes: 1,
      inner: 0.05,
      shape: DECAL.disk,
      sx: 2.2,
      sz: 2.2,
    });
    batch.end();
    const marked = await shoot(floor.scene);
    const best = Array.from({ length: 80 }, (_, i) => {
      const a = (i / 80) * Math.PI * 2;
      let top = 1;
      for (let r = 2.2; r >= 1.9; r -= 0.5 / SCALE) {
        const at = [Math.sin(a) * r, Math.cos(a) * r] as const;
        top = Math.max(top, contrast(luminance(marked(...at)), luminance(bare(...at))));
      }
      return top;
    }).sort((a, b) => a - b);
    // One place in twenty may fall on the seam of two stripes.
    expect(best[4], `lamp ${hue.toString(16)}`).toBeGreaterThanOrEqual(3);
    batch.mesh.removeFromParent();
    floor.dispose();
  }
  batch.dispose();
});

test.each(['white_void', 'bloom_gallery'] as const)(
  '%s: a lamp colours the floor in its own hue',
  async (id) => {
    const palette = ZONE_PALETTES[id];
    const floor = litFloor(palette, palette.accent);
    const lit = (await shoot(floor.scene))(0, 0);
    for (const m of floor.glow.meshes) m.visible = false;
    for (const l of floor.pool.lights) l.visible = false;
    const plain = (await shoot(floor.scene))(0, 0);
    const hue = new THREE.Color(palette.accent);
    const parts = [hue.r, hue.g, hue.b];
    const strong = parts.indexOf(Math.max(...parts));
    const weak = parts.indexOf(Math.min(...parts));
    const lean = (c: Rgb) => (c[strong] ?? 0) / (c[weak] ?? 1);
    expect(lean(lit)).toBeGreaterThan(lean(plain) * 1.1);
    floor.dispose();
  },
);

test.each(['frost_monolith', 'corroded_noir'] as const)(
  '%s: the floor is dark along the foot of a prop, until the prop breaks',
  async (id) => {
    const scene = new THREE.Scene();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicNodeMaterial({ color: 0xb0b0b0 }),
    );
    ground.rotateX(-Math.PI / 2);
    ground.position.set(MID.x, 0, MID.z);
    const crate = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const contact = createGroundContact(
      { props: [{ kind: 'crate', x: MID.x, z: MID.z, rot: 0, yaw: 0 }], lights: [] } as unknown as Level,
      new Map([['crate', footprintOf(crate)]]),
      ZONE_PALETTES[id],
    );
    if (!contact) throw new Error('no contact');
    scene.add(ground, contact.mesh);
    const standing = await shoot(scene);
    const far = luminance(standing(2.5, 0));
    for (const [x, z] of [
      [0.52, 0],
      [-0.52, 0],
      [0, 0.52],
      [0, -0.52],
    ] as const)
      expect(luminance(standing(x, z)) / far, `${x}, ${z}`).toBeLessThan(0.6);
    // It fades out within half a metre.
    expect(luminance(standing(1.05, 0)) / far).toBeGreaterThan(0.95);
    contact.hide(0);
    const broken = await shoot(scene);
    expect(luminance(broken(0.52, 0)) / far).toBeGreaterThan(0.98);
    contact.dispose();
    crate.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
  },
);
