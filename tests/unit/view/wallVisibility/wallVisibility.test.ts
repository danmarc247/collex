import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { TILESETS } from '../../../../src/game/view/level/tilesets';
import { buildWallChunks, CHUNK_TILES, wallHeight } from '../../../../src/game/view/level/walls/wallGeometry';
import { BodyBlobs } from '../../../../src/game/view/wallVisibility/bodyBlobs';
import { CUT, cutWeight } from '../../../../src/game/view/wallVisibility/cutRule';
import { cutStrength } from '../../../../src/game/view/wallVisibility/cutStrength';
import { wallVisibilityFrom } from '../../../../src/game/view/wallVisibility/mode';
import { mayShow, SEEN } from '../../../../src/game/view/wallVisibility/outlines';
import { isBehindWall } from '../../../../src/game/view/wallVisibility/sight';
import { HEX_DIRS, HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../../../../src/sim/hex';
import { buildLevel, cellIndex, type Level, Tile } from '../../../../src/sim/level';

const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
const dirX = Math.sin(CAMERA.azimuth);
const dirZ = Math.cos(CAMERA.azimuth);
const eyeOver = (x: number, z: number) => ({
  x: x + dirX * flat,
  y: Math.sin(CAMERA.pitch) * CAMERA.distance,
  z: z + dirZ * flat,
});
const BODY = [0.2, 0.6, 1, 1.4, 1.8];

/** Share of the walkable cells (every third) on which the whole body is out of sight. */
function hiddenShare(level: Level, cut: boolean): number {
  const top = wallHeight(level, 0, 0);
  let all = 0;
  let hidden = 0;
  for (let i = 0; i < level.tiles.length; i += 3) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    const p = hexToWorld(i % level.w, Math.floor(i / level.w));
    const eye = eyeOver(p.x, p.z);
    const covered = (flat / eye.y) * top;
    const topAt = (x: number, z: number) => {
      const c = worldToHex(x, z);
      const w = hexToWorld(c.col, c.row);
      const dx = w.x - p.x;
      const dz = w.z - p.z;
      const k = cutWeight(dx * dirX + dz * dirZ, dx * dirZ - dz * dirX, covered);
      return top + (CUT.edge - top) * k;
    };
    all++;
    if (BODY.every((y) => isBehindWall(level, top, eye, p.x, y, p.z, cut ? topAt : undefined))) hidden++;
  }
  return hidden / all;
}

/** Floor cells within `steps` cells on foot. */
function walkFrom(level: Level, start: number, steps: number): Set<number> {
  const seen = new Set([start]);
  let edge = [start];
  for (let n = 0; n < steps; n++) {
    const next: number[] = [];
    for (const i of edge) {
      const row = Math.floor(i / level.w);
      for (const [dc, dr] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
        const k = cellIndex(level, (i % level.w) + dc, row + dr);
        if (level.tiles[k] !== Tile.FLOOR || seen.has(k)) continue;
        seen.add(k);
        next.push(k);
      }
    }
    edge = next;
  }
  return seen;
}

describe('wall visibility', () => {
  it('outlines hidden actors and attacks unless a different mode is requested', () => {
    expect(wallVisibilityFrom('')).toBe('outline');
    expect(wallVisibilityFrom('?walls=nonsense')).toBe('outline');
    expect(wallVisibilityFrom('?walls=outline')).toBe('outline');
    expect(wallVisibilityFrom('?walls=cut')).toBe('cut');
    expect(wallVisibilityFrom('?walls=cut-hidden')).toBe('cut-hidden');
  });

  it('finds the player hidden on some cells today and on none when the walls are cut', () => {
    const level = buildLevel('tenement', 7, 1, 'corroded_noir');
    expect(hiddenShare(level, false)).toBeGreaterThan(0.05);
    expect(hiddenShare(level, true)).toBe(0);
  });

  it('cuts only between the player and the camera', () => {
    expect(cutWeight(1, 0, 2.7)).toBe(1);
    expect(cutWeight(-2, 0, 2.7)).toBe(0);
    expect(cutWeight(1, 3, 2.7)).toBe(0);
    expect(cutWeight(8, 0, 2.7)).toBe(0);
  });

  it('does not reveal enemies that sleep, are far away or are cloaked', () => {
    expect(mayShow(true, 4)).toBe(true);
    expect(mayShow(false, 4)).toBe(false);
    expect(mayShow(true, 4, 0.2)).toBe(false);
    expect(mayShow(true, (SEEN + 1) ** 2)).toBe(false);
  });

  it('gives every vertex of a column the same centre, and adds nothing when columns cannot sink', () => {
    const level = buildLevel('tenement', 7, 1, 'corroded_noir');
    const plain = buildWallChunks(level);
    const cut = buildWallChunks(level, undefined, CHUNK_TILES, true);
    expect(plain.every((c) => !c.geometry.hasAttribute('aCell'))).toBe(true);
    const at = new THREE.Vector3();
    for (const { geometry } of cut) {
      const pos = geometry.getAttribute('position');
      const cell = geometry.getAttribute('aCell');
      expect(cell.count).toBe(pos.count);
      for (let i = 0; i < pos.count; i += 97) {
        at.fromBufferAttribute(pos, i);
        expect(Math.hypot(at.x - cell.getX(i), at.z - cell.getY(i))).toBeLessThan(0.63);
        const c = worldToHex(cell.getX(i), cell.getY(i));
        expect(level.tiles[cellIndex(level, c.col, c.row)]).not.toBe(Tile.FLOOR);
      }
    }
  });

  it('sinks the walls only while the player is covered, and slides instead of jumping', () => {
    const level = buildLevel('tenement', 7, 1, 'corroded_noir');
    const top = wallHeight(level, 0, 0);
    let open: { x: number; z: number } | null = null;
    let covered: { x: number; z: number } | null = null;
    for (let i = 0; i < level.tiles.length && !(open && covered); i++) {
      if (level.tiles[i] !== Tile.FLOOR) continue;
      const p = hexToWorld(i % level.w, Math.floor(i / level.w));
      if (isBehindWall(level, top, eyeOver(p.x, p.z), p.x, 1, p.z)) covered ??= { x: p.x, z: p.z };
      else open ??= { x: p.x, z: p.z };
    }
    if (!open || !covered) throw new Error('level has no such cells');
    const next = (now: number, at: { x: number; z: number }) =>
      cutStrength(now, 'cut-hidden', level, top, eyeOver(at.x, at.z), at, 1 / 60);
    expect(next(0, open)).toBe(0);
    expect(next(0, covered)).toBeGreaterThan(0);
    expect(next(0, covered)).toBeLessThan(0.1);
    expect(next(1, open)).toBeGreaterThan(0.9);
    expect(cutStrength(0, 'cut', level, top, eyeOver(open.x, open.z), open, 1 / 60)).toBe(1);
  });

  it('slides through an occlusion edge in both directions without oscillating at rest', () => {
    const level = buildLevel('foundry', 7, 1, 'ferrofluid_forge');
    const top = wallHeight(level, 0, 0, TILESETS.ferrofluid_forge);
    const covered = (p: { x: number; z: number }) => isBehindWall(level, top, eyeOver(p.x, p.z), p.x, 1, p.z);
    const i = level.tiles.findIndex((tile, i) => {
      const x = i % level.w,
        z = Math.floor(i / level.w);
      return (
        tile === Tile.FLOOR &&
        x + 1 < level.w &&
        level.tiles[i + 1] === Tile.FLOOR &&
        !covered(hexToWorld(x, z)) &&
        covered(hexToWorld(x + 1, z))
      );
    });
    expect(i).toBeGreaterThanOrEqual(0);
    const start = hexToWorld(i % level.w, Math.floor(i / level.w));
    let now = 0;
    for (const direction of [1, -1]) {
      for (let tick = 0; tick < 45; tick++) {
        const along = Math.min(1, tick / 20);
        const p = { x: start.x + HEX_W * (direction === 1 ? along : 1 - along), z: start.z };
        const next = cutStrength(now, 'cut-hidden', level, top, eyeOver(p.x, p.z), p, 1 / 60);
        expect(Math.abs(next - now)).toBeLessThanOrEqual(1 / 12 + 1e-8);
        if (tick >= 33) expect(next).toBe(direction === 1 ? 1 : 0);
        now = next;
      }
    }
  });

  it.each(['corroded_noir', 'ferrofluid_forge', 'white_void'] as const)(
    'every floor cell revealed by a cut in %s stays nearby on foot',
    (zone) => {
      const level = buildLevel(zone === 'corroded_noir' ? 'tenement' : 'foundry', 7, 1, zone);
      const top = wallHeight(level, 0, 0, TILESETS[zone]);
      const radius = 9;
      const rows = Math.ceil(radius / HEX_ROW),
        cols = Math.ceil(radius / HEX_W) + 1;
      let shown = 0;
      let far = 0;
      for (let i = 0; i < level.tiles.length; i += 41) {
        if (level.tiles[i] !== Tile.FLOOR) continue;
        const p = hexToWorld(i % level.w, Math.floor(i / level.w));
        const eye = eyeOver(p.x, p.z);
        const covered = (flat / eye.y) * top;
        const topAt = (x: number, z: number) => {
          const c = worldToHex(x, z);
          const w = hexToWorld(c.col, c.row);
          const dx = w.x - p.x;
          const dz = w.z - p.z;
          return top + (CUT.edge - top) * cutWeight(dx * dirX + dz * dirZ, dx * dirZ - dz * dirX, covered);
        };
        const near = walkFrom(level, i, 12);
        const r = Math.floor(i / level.w),
          q = i % level.w;
        for (let row = Math.max(0, r - rows); row <= Math.min(level.h - 1, r + rows); row++) {
          for (let col = Math.max(0, q - cols); col <= Math.min(level.w - 1, q + cols); col++) {
            const k = cellIndex(level, col, row);
            if (level.tiles[k] !== Tile.FLOOR) continue;
            const c = hexToWorld(col, row);
            if (Math.hypot(c.x - p.x, c.z - p.z) > radius) continue;
            if (!isBehindWall(level, top, eye, c.x, 0, c.z)) continue;
            if (isBehindWall(level, top, eye, c.x, 0, c.z, topAt)) continue;
            shown++;
            if (!near.has(k)) far++;
          }
        }
      }
      expect(shown).toBeGreaterThan(100);
      expect(far).toBe(0);
    },
  );

  it('draws 50 covered enemies in one call', () => {
    const blobs = new BodyBlobs(new THREE.MeshBasicNodeMaterial());
    const part = new THREE.BoxGeometry(0.4, 0.2, 0.1).translate(1, 0, 0);
    const world = new THREE.Matrix4().makeTranslation(5, 0, 0);
    for (let i = 0; i < 50 * 14; i++) blobs.push(part, world, null);
    blobs.end();
    expect(blobs.mesh.count).toBe(700);
    const m = new THREE.Matrix4();
    blobs.mesh.getMatrixAt(0, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    const size = new THREE.Vector3().setFromMatrixScale(m);
    expect(at.x).toBeCloseTo(6);
    expect(size.x).toBeCloseTo(0.2);
    expect(size.y).toBeCloseTo(0.1);
  });
});
