/**
 * Draws a piece of floor or wall of a Zone in plain white light and measures it. Colours are linear, without
 * tone mapping. The numbers of build 131 come from the same code (`surfaceWear131.data.ts`).
 */
import { positionWorld, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { loadSurface } from '../../../src/engine/assets/loader';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { createWearMask } from '../../../src/game/view/level/floor/wearMask';
import { patternsArrived } from '../../../src/game/view/level/harmony/patternDetail';
import { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { createWallMaterial } from '../../../src/game/view/level/walls/wallMaterial';
import { wallSurfaceFor } from '../../../src/game/view/level/walls/wallSurface';
import { HEX_R } from '../../../src/sim/core';
import { type Level, Surface, Tile } from '../../../src/sim/level';

/** Pixels per metre at the nearest camera of the game: 9 m away, 46 degrees, a picture 1080 px high. */
export const NEAREST = 1080 / (2 * 9 * Math.tan((46 * Math.PI) / 360));
/** Enough to hold a room, for mean colours and for repeats. */
export const ROOM = 40;
const SIZE = 512;

export interface Patch {
  readonly size: number;
  /** Linear RGBA, row by row. */
  readonly px: Float32Array;
}

const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
let ready: Promise<unknown> | null = null;

async function draw(mesh: THREE.Mesh, camera: THREE.Camera): Promise<Patch> {
  ready ??= renderer.init();
  await ready;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-0.55, 1, 0.35);
  scene.add(mesh, key, new THREE.HemisphereLight(0xffffff, 0xffffff, 2));
  const target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  const px = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array;
  renderer.setRenderTarget(null);
  target.dispose();
  return { size: SIZE, px: Float32Array.from(px) };
}

function above(scale: number): THREE.Camera {
  const half = SIZE / 2 / scale;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
  camera.position.set(MID, 20, MID);
  camera.up.set(0, 0, -1);
  camera.lookAt(MID, 0, MID);
  camera.updateMatrixWorld();
  return camera;
}
/** The middle of the piece, away from the corner where every pattern starts. */
const MID = 23;

function ground(material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), material);
  mesh.position.set(MID, 0, MID);
  return mesh;
}

const W = 44;
const H = 50;
/** One hall with a wall round it. The way from the start to the gate crosses the middle. */
const HALL = {
  w: W,
  h: H,
  tiles: Array.from({ length: W * H }, (_, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    return x < 2 || y < 2 || x > W - 3 || y > H - 3 ? Tile.WALL : Tile.FLOOR;
  }),
  rooms: [],
  stations: [],
  start: { x: 5, z: MID - 2 },
  exit: { x: 41, z: MID + 2 },
} as unknown as Level;

/** The concrete floor of a Zone without paint on it. `dry` leaves its puddles out, which hide the ground. */
export async function floorPatch(id: TilesetId, scale: number, dry = false): Promise<Patch> {
  const surface = dry ? { ...TILESET_FLOOR[id], wet: -2 } : TILESET_FLOOR[id];
  const look = FLOOR[Surface.CONCRETE];
  if (!look) throw new Error('no concrete');
  const maps = await loadSurface(surface.set);
  const wear = createWearMask(HALL);
  const material = createFloorMaterial({
    maps,
    look,
    paint: new PaintLayer(48, 48, 'low'),
    uniforms: createLevelUniforms(),
    detail: true,
    flooded: false,
    surfaceKind: Surface.CONCRETE,
    tileset: TILESETS[id],
    surface: { look: surface, mean: floorMeanColor(surface.set) },
    wear,
    testMode: false,
  });
  const patch = await draw(ground(material), above(scale));
  material.dispose();
  wear.texture.dispose();
  return patch;
}

/** The photograph as it was taken: its natural size, the brightness of the Zone, the same light, nothing else. */
export async function scanPatch(id: TilesetId, scale: number): Promise<Patch> {
  const { set, tint } = TILESET_FLOOR[id];
  const maps = await loadSurface(set);
  const mean = floorMeanColor(set);
  const goal = new THREE.Color(tint);
  const place = positionWorld.xz.mul(vec2(1, -1)).div(maps.tile);
  const material = new THREE.MeshStandardNodeMaterial();
  material.colorNode = texture(maps.color, place).rgb.mul(
    vec3(goal.r / mean.r, goal.g / mean.g, goal.b / mean.b),
  );
  material.roughnessNode = texture(maps.orm, place).g;
  const patch = await draw(ground(material), above(scale));
  material.dispose();
  return patch;
}

/** Eight faces of the hexagonal wall next to each other, 2.6 m high, flat. */
export async function wallPatch(id: TilesetId): Promise<Patch> {
  const material = createWallMaterial(
    await loadSurface(wallSurfaceFor(TILESETS[id])),
    true,
    TILESETS[id],
    false,
  );
  await patternsArrived();
  const faces = 8;
  const height = 2.6;
  const geometry = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uvs: number[] = [];
  const expose: number[] = [];
  const index: number[] = [];
  for (let f = 0; f < faces; f++) {
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      pos.push((f + u - faces / 2) * HEX_R, v * height, 0);
      uvs.push((f + u) * HEX_R, v * height);
      expose.push(v, u, 0, 0);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => f * 4 + k));
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aExpose', new THREE.Float32BufferAttribute(expose, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const half = height / 2;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
  camera.position.set(0, half, 10);
  camera.updateMatrixWorld();
  const patch = await draw(new THREE.Mesh(geometry, material), camera);
  material.dispose();
  geometry.dispose();
  return patch;
}

const lum = (px: Float32Array, i: number) =>
  0.2126 * (px[i * 4] ?? 0) + 0.7152 * (px[i * 4 + 1] ?? 0) + 0.0722 * (px[i * 4 + 2] ?? 0);

function brightness({ size, px }: Patch): Float32Array {
  return Float32Array.from({ length: size * size }, (_, i) => lum(px, i));
}
const average = (v: Float32Array) => v.reduce((a, b) => a + b, 0) / v.length;

/** Mean linear colour. */
export function meanColour({ size, px }: Patch): [number, number, number] {
  const sum = [0, 0, 0];
  for (let i = 0; i < size * size; i++)
    for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (px[i * 4 + c] ?? 0);
  return sum.map((s) => s / size / size) as [number, number, number];
}

/** Grain: how far a pixel differs from the 9 x 9 pixels round it, as a part of the mean brightness. */
export function fineContrast(patch: Patch): number {
  const v = brightness(patch);
  const { size } = patch;
  const mean = average(v);
  let sum = 0;
  let n = 0;
  for (let y = 4; y < size - 4; y += 3)
    for (let x = 4; x < size - 4; x += 3) {
      let near = 0;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) near += v[(y + j) * size + x + i] ?? 0;
      sum += ((v[y * size + x] ?? 0) - near / 81) ** 2;
      n++;
    }
  return Math.sqrt(sum / n) / mean;
}

/** How much of the pattern comes back after `shift` pixels, to the right and down: 1 is an exact repeat. */
export function repeat(patch: Patch, shift: number): number {
  const v = brightness(patch);
  const { size } = patch;
  const at = Math.round(shift);
  const along = (dx: number, dy: number) => {
    let ab = 0;
    let aa = 0;
    let bb = 0;
    const mean = average(v);
    for (let y = 0; y < size - dy; y += 2)
      for (let x = 0; x < size - dx; x += 2) {
        const a = (v[y * size + x] ?? 0) - mean;
        const b = (v[(y + dy) * size + x + dx] ?? 0) - mean;
        ab += a * b;
        aa += a * a;
        bb += b * b;
      }
    return ab / Math.sqrt(aa * bb);
  };
  return Math.max(along(at, 0), along(0, at));
}

/** Distance of two linear colours as the eye sees it (OKLab). */
export function okDistance(a: readonly number[], b: readonly number[]): number {
  const lab = ([r = 0, g = 0, bl = 0]: readonly number[]) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ] as const;
  };
  const p = lab(a);
  const q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
