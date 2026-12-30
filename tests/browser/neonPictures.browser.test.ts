/** The abstract neon pictures (grit-and-line) as the graphics card draws them. VITE_GRADE_WEBGPU=1 runs them on WebGPU. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { jumpToZone } from '../../src/game/deployZone';
import { TELEGRAPH } from '../../src/game/view/fx/fx-tuning';
import { createLevelView } from '../../src/game/view/level';
import { chromaOf, lightnessOf } from '../../src/game/view/level/harmony/colour';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import type { ZoneTileset } from '../../src/game/view/level/litter/litterTable.data';
import { createGlass } from '../../src/game/view/level/pictures/surface';
import { PICTURES } from '../../src/game/view/level/pictures/table.data';
import { resolveLightWalls } from '../../src/game/view/level/stations/lightWall';
import type { TilesetId } from '../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import type { ViewContext } from '../../src/game/view/types';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { TIER_COLORS, type Tier } from '../../src/sim/items';
import { zoneSim } from '../unit/view/litter/zoneSims';

const WEBGPU = import.meta.env.VITE_GRADE_WEBGPU === '1';
const BACK_END = WEBGPU ? 'WebGPU' : 'WebGL 2';
const W = 230;
const H = 130;
const IDS = Object.keys(PICTURES) as ZoneTileset[];
let renderer: THREE.WebGPURenderer;
const target = new THREE.RenderTarget(W, H);

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({
    canvas: document.createElement('canvas'),
    forceWebGL: !WEBGPU,
  });
  await renderer.init();
  const { isWebGPUBackend = false } = renderer.backend as { isWebGPUBackend?: boolean };
  expect(isWebGPUBackend).toBe(WEBGPU);
});
afterAll(() => {
  target.dispose();
  renderer.dispose();
});

/** Brightness of every pixel, 0 to 1, and the draw calls it took. */
async function shoot(scene: THREE.Scene, camera: THREE.Camera) {
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const calls = renderer.info.render.drawCalls;
  const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H);
  renderer.setRenderTarget(null);
  // WebGPU pads every line of a copy to 256 bytes.
  const line = px.length >= H * W * 4 + 256 ? Math.ceil((W * 4) / 256) * 256 : W * 4;
  const light = new Float32Array(W * H);
  const rgb = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * line + x * 4;
      for (let k = 0; k < 3; k++) rgb[(y * W + x) * 3 + k] = (px[i + k] as number) / 255;
      light[y * W + x] = Math.max(px[i] as number, px[i + 1] as number, px[i + 2] as number) / 255;
    }
  return { light, rgb, calls };
}

const mean = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
const changed = (a: Float32Array, b: Float32Array, by = 0.03) =>
  a.reduce((n, v, i) => n + (Math.abs(v - (b[i] as number)) > by ? 1 : 0), 0) / a.length;
/** 1 for the same drawing, 0 for two that have nothing to do with each other; colour and brightness do not count. */
function likeness(a: Float32Array, b: Float32Array): number {
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    const [x, y] = [(a[i] as number) - ma, (b[i] as number) - mb];
    ab += x * y;
    aa += x * x;
    bb += y * y;
  }
  return ab / Math.sqrt(aa * bb);
}

/** One screen, filling the picture. */
function pane(id: ZoneTileset) {
  const u = createLevelUniforms();
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const at = geometry.getAttribute('uv').clone();
  for (let i = 0; i < at.count; i++) at.setXY(i, (at.getX(i) - 0.5) * (W / H), at.getY(i) - 0.5);
  geometry.setAttribute('aAt', at);
  const material = createGlass(id, u);
  // The paper of a white Zone is lit like everything else there: full light, straight from the front.
  scene.add(new THREE.Mesh(geometry, material), new THREE.AmbientLight(0xffffff, Math.PI));
  return {
    /** How much is drawn at every pixel: light on black glass, ink on white paper. */
    async at(seconds: number) {
      u.lightTime.value = seconds;
      const { light } = await shoot(scene, camera);
      return ZONE_PALETTES[id].pale ? light.map((v) => 1 - v) : light;
    },
    async colours(seconds: number) {
      u.lightTime.value = seconds;
      return (await shoot(scene, camera)).rgb;
    },
    close() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// Scenario: One motif per Zone
test(`${BACK_END}: every Zone draws a picture of its own that comes round slowly and never flashes`, async () => {
  const stills = new Map<ZoneTileset, Float32Array>();
  for (const id of IDS) {
    const { cycle } = PICTURES[id];
    const p = pane(id);
    try {
      const still = await p.at(0);
      stills.set(id, still);
      const lit = still.reduce((n, v) => n + (v > 0.35 ? 1 : 0), 0) / still.length;
      expect.soft(lit, `${id}: lines`).toBeGreaterThan(0.02);
      expect.soft(lit, `${id}: empty ground`).toBeLessThan(0.6);
      expect.soft(changed(still, await p.at(cycle / 3)), `${id}: moves`).toBeGreaterThan(0.01);
      expect.soft(changed(still, await p.at(cycle), 0.06), `${id}: comes round`).toBeLessThan(0.01);
      const levels: number[] = [];
      for (let k = 0; k < 12; k++) levels.push(mean(await p.at((k / 12) * cycle)));
      // The light of a whole picture stays even, so that it never pulses like a warning.
      expect.soft(Math.max(...levels) / Math.min(...levels), `${id}: even light`).toBeLessThan(1.35);
    } finally {
      p.close();
    }
  }
  for (const [i, a] of IDS.entries())
    for (const b of IDS.slice(i + 1))
      expect
        .soft(likeness(stills.get(a) as Float32Array, stills.get(b) as Float32Array), `${a} and ${b}`)
        .toBeLessThan(0.6);
}, 180_000);

/** The least saturated of the attack warnings and the coloured loot tiers. */
const LOUDEST = Math.min(
  ...[TELEGRAPH.color, ...[2, 3, 4, 5, 6].map((t) => TIER_COLORS[t as Tier])].map((c) =>
    chromaOf(new THREE.Color(c)),
  ),
);
const hueOf = (c: THREE.Color): number => c.getHSL({ h: 0, s: 0, l: 0 }).h * 360;
const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

test.each(IDS)(
  `${BACK_END}: %s is drawn in the two hues of its palette and no other`,
  async (id) => {
    const palette = ZONE_PALETTES[id];
    const own = [palette.light, palette.accent].map((hex) => new THREE.Color(hex));
    const most = Math.max(...own.map(chromaOf));
    const p = pane(id);
    try {
      let [strongest, off, black, bright] = [0, 0, 0, 0];
      const turns = [0, 0.3, 0.6];
      for (const turn of turns) {
        const rgb = await p.colours(turn * PICTURES[id].cycle);
        const c = new THREE.Color();
        for (let i = 0; i < W * H; i++) {
          c.fromArray(rgb, i * 3);
          const [lightness, chroma] = [lightnessOf(c), chromaOf(c)];
          if (Math.max(c.r, c.g, c.b) <= 1 / 255) black++;
          if (lightness > 0.8) bright++;
          // The steps of eight bits turn the hue of what is nearly black.
          if (lightness < 0.35) continue;
          strongest = Math.max(strongest, chroma);
          if (chroma > 0.05) off = Math.max(off, Math.min(...own.map((o) => apart(hueOf(o), hueOf(c)))));
        }
      }
      const share = (n: number) => n / (W * H * turns.length);
      console.info(
        `PALETTE ${id} strongest ${strongest.toFixed(3)} palette ${most.toFixed(3)} limit ${LOUDEST.toFixed(3)} hue off ${off.toFixed(1)} black ${share(black).toFixed(2)} bright ${share(bright).toFixed(2)}`,
      );
      expect(strongest, 'saturation').toBeLessThanOrEqual(most + 0.012);
      expect(strongest, 'below warnings and loot').toBeLessThan(LOUDEST);
      expect(off, 'degrees from the nearer hue').toBeLessThan(14);
      if (palette.pale) expect(share(bright), 'white paper').toBeGreaterThan(0.6);
      else expect(share(black), 'black ground').toBeGreaterThan(0.25);
    } finally {
      p.close();
    }
  },
  60_000,
);

/** A Zone on mid quality, seen by a camera straight before the first of its screens. */
async function zone(id: ZoneTileset, calm: Partial<ViewContext>) {
  const sim = zoneSim(id);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 60);
  const ctx: ViewContext = {
    renderer,
    scene,
    camera,
    quality: QUALITY.mid,
    testMode: true,
    reducedMotion: false,
    ...calm,
  };
  const view = createLevelView(ctx, sim);
  await view.ready;
  const all = view.group.getObjectByName('neon-pictures-all') as THREE.Group;
  const glass = all.getObjectByName('neon-pictures') as THREE.Mesh;
  // The four corners of the first pane.
  const corner = (i: number) =>
    new THREE.Vector3().fromBufferAttribute(glass.geometry.getAttribute('position'), i);
  const [a, b, c] = [corner(0), corner(1), corner(2)];
  const middle = a.clone().add(c).multiplyScalar(0.5);
  const out = b.clone().sub(a).cross(c.clone().sub(b)).normalize();
  const focus = { x: middle.x + out.x * 2, z: middle.z + out.z * 2 };
  camera.position.copy(middle).addScaledVector(out, 2);
  camera.lookAt(middle);
  camera.updateMatrixWorld(true);
  return {
    all,
    async at(time: number) {
      const frame = { focus, alpha: 1, time, tick: Math.round(time * 60), dt: 1 / 60, azimuth: 0 };
      view.update(sim, [], frame);
      // Only the pictures: rain and lamps of the level have a clock of their own.
      const only = new THREE.Scene();
      const parent = all.parent as THREE.Object3D;
      only.add(all, new THREE.AmbientLight(0xffffff, 1));
      const shot = await shoot(only, camera);
      parent.add(all);
      return shot;
    },
    close() {
      view.dispose();
      destroySim(sim);
    },
  };
}

// Scenario: Still when asked
test.each([
  ['normal settings', {}, true],
  ['reduced motion', { reducedMotion: true }, false],
  ['reduced flashing', { reduceFlashing: true }, false],
] as const)(
  'a screen on the wall with %s',
  async (_, calm, moves) => {
    for (const id of ['corroded_noir', 'white_void'] as const) {
      const v = await zone(id, calm);
      try {
        const a = await v.at(4);
        const b = await v.at(4 + PICTURES[id].cycle / 3);
        expect(mean(a.light), `${id}: is drawn`).toBeGreaterThan(0.02);
        if (moves) expect(changed(a.light, b.light), id).toBeGreaterThan(0.01);
        else expect(changed(a.light, b.light, 0), id).toBe(0);
        // Housing, glass and light of the screens, housing and glass of the gate.
        expect(a.calls, `${id}: draw calls`).toBeLessThanOrEqual(5);
      } finally {
        v.close();
      }
    }
  },
  120_000,
);

/** The light walls of a place and nothing else, straight from the front, with everything calm. */
async function lightWall(id: string, testMode: boolean) {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  if (!debugTravel(sim, id) && !jumpToZone(sim, id)) throw new Error(`Could not start ${id}`);
  const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 80);
  const ctx: ViewContext = {
    renderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.mid,
    testMode,
    // No film starts and nothing swings: what is left is the wall itself.
    reducedMotion: true,
  };
  const view = createLevelView(ctx, sim);
  await view.ready;
  try {
    const [wall] = resolveLightWalls(sim.level, id as TilesetId);
    if (!wall) throw new Error(`${id} has no light wall`);
    const focus = { x: wall.x + wall.nx * 9, z: wall.z + wall.nz * 9 };
    view.update(sim, [], { focus, alpha: 1, time: 1, tick: 60, dt: 1 / 60, azimuth: 0 });
    camera.position.set(focus.x, 6, focus.z);
    camera.lookAt(wall.x, 5, wall.z);
    camera.updateMatrixWorld(true);
    const only = new THREE.Scene();
    only.add(view.group.getObjectByName('light-walls') as THREE.Mesh);
    return (await shoot(only, camera)).light;
  } finally {
    view.dispose();
    destroySim(sim);
  }
}

// Scenario: Picture of the Zone on its wall
test.each([
  ['corroded_noir', true],
  ['white_void', true],
  ['projection_sanctuary', false],
] as const)(
  'the light wall of %s carries a drawing: %s',
  async (id, carries) => {
    // The fixed pictures of ?test=1 leave the drawing out, so they show the bare wall.
    const bare = await lightWall(id, true);
    const shown = await lightWall(id, false);
    expect(changed(bare, new Float32Array(bare.length)), 'the wall is in the picture').toBeGreaterThan(0.01);
    if (carries) expect(changed(bare, shown)).toBeGreaterThan(0.02);
    else expect(changed(bare, shown)).toBe(0);
  },
  60_000,
);
