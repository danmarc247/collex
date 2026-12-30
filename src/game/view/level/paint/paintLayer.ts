/**
 * Paint layer: every splash ever thrown on a level, and how the floor reads it.
 *
 * Events queue up; `flush()` once per frame lands a few of them and uploads the touched tiles, both
 * bounded, so a burst of kills costs several cheap frames instead of one expensive one.
 */

import { float, floor, int, texture, uniform, vec2 } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx';
import type { TierName } from '../../../../engine/quality';
import { HEX_R, hexToWorld } from '../../../../sim/core';
import { Paint } from '../../../../sim/world/events';
import { seedOf } from '../rng';
import { PAINT } from '../tuning';
import { PaintAge } from './paintAge';
import { paintGrain } from './paintGrain';
import { type PaintNodes, shadePaint } from './paintShade';
import { type PaintShapeKind, paintShapes, STROKE_HALF } from './paintShapes';
import { PAINT_EDGE, PaintTiles, TILE_INNER, TILE_TEXELS } from './paintTiles';

/** A `splat` event as the view needs it. */
export interface Splash {
  x: number;
  z: number;
  radius: number;
  angle: number;
  streak: number;
  kill?: true;
}

type Mark =
  | { kind: PaintShapeKind; x: number; z: number; scale: number; angle: number; reach: number; color: number }
  | { kind: 'erase'; x: number; z: number };

const TILE_BYTES = TILE_TEXELS * TILE_TEXELS * 4;

export class PaintLayer {
  readonly texture: THREE.DataArrayTexture;
  /** Texels per metre: the same on every level of a quality tier. */
  readonly ppm: number;
  /** Splashes drawn so far. */
  marks = 0;
  /** Bytes the last `flush()` handed to the graphics card. */
  uploadedBytes = 0;
  private readonly tiles: PaintTiles;
  private readonly age: PaintAge;
  private readonly queue: Mark[] = [];
  private readonly cols: UniformNode<'float', number>;
  private readonly world: UniformNode<'vec2', THREE.Vector2>;
  /** Simulation time relative to the epoch of the age map. */
  private readonly now: UniformNode<'float', number>;

  constructor(w: number, h: number, tier: TierName) {
    this.ppm = PAINT.texelsPerMetre[tier];
    this.tiles = new PaintTiles(w, h, this.ppm);
    this.age = new PaintAge(w, h);
    this.cols = uniform(this.tiles.cols);
    this.world = uniform(new THREE.Vector2(this.age.cols, this.age.rows));
    this.now = uniform(0);
    const { cols, rows, data } = this.tiles;
    this.texture = new THREE.DataArrayTexture(data, TILE_TEXELS, TILE_TEXELS, cols * rows);
    this.texture.name = 'level-paint';
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    for (const kind of ['kill', 'pool', 'stroke', 'foam'] as const) paintShapes(kind);
  }

  /** True while paint waits to be drawn or uploaded. */
  get busy(): boolean {
    return this.queue.length > 0 || this.tiles.dirty.size > 0 || this.age.dirty;
  }

  splat(e: Splash, paint: number): void {
    if (paint === Paint.NONE) return;
    const color = PAINT.colors[paint] ?? 0xffffff;
    if (!e.kill && e.streak > 0) {
      // A swing: the event names the middle of the arc at (sin, cos) of the angle, the stroke runs across.
      const scale = Math.max(e.streak / 2 / STROKE_HALF, 0.12);
      this.queue.push({
        kind: 'stroke',
        x: e.x,
        z: e.z,
        scale,
        angle: -e.angle,
        reach: e.streak / 2 + 1,
        color,
      });
      return;
    }
    const radius = Math.max(e.radius, 0.2);
    const kind = e.kill ? 'kill' : 'pool';
    const reach = radius * (e.kill ? 2.4 : 1.7) + 1;
    this.queue.push({ kind, x: e.x, z: e.z, scale: radius, angle: e.angle, reach, color });
  }

  foam(x: number, z: number): void {
    const color = PAINT.colors[Paint.FOAM] ?? 0x9aa1a6;
    this.queue.push({ kind: 'foam', x, z, scale: 0.9, angle: 0, reach: 2, color });
  }

  erase(col: number, row: number): void {
    const p = hexToWorld(col, row);
    this.queue.push({ kind: 'erase', x: p.x, z: p.z });
  }

  /** Lands waiting paint and uploads what changed. Call once per frame with the simulation time. */
  flush(time: number): void {
    this.uploadedBytes = 0;
    this.age.rebase(time);
    this.now.value = time - this.age.epoch;
    let throws = PAINT.throwsPerFrame;
    let taken = 0;
    for (const mark of this.queue) {
      if (mark.kind === 'erase') this.tiles.eraseHex(mark.x, mark.z, HEX_R * 1.1);
      else {
        if (throws-- === 0) break;
        this.land(mark, time);
      }
      taken++;
    }
    if (taken > 0) this.queue.splice(0, taken);
    this.upload();
  }

  private land(m: Exclude<Mark, { kind: 'erase' }>, time: number): void {
    const list = paintShapes(m.kind);
    const shape = list[seedOf(m.x, m.z, m.angle, m.scale) % list.length];
    if (!shape) return;
    this.tiles.stamp({ shape, x: m.x, z: m.z, scale: m.scale, angle: m.angle, color: m.color });
    this.age.mark(m.x, m.z, m.reach, m.angle, time);
    this.marks++;
  }

  private upload(): void {
    if (this.age.dirty) {
      this.age.dirty = false;
      this.age.texture.needsUpdate = true;
      this.uploadedBytes += this.age.bytes;
    }
    const { dirty } = this.tiles;
    if (dirty.size === 0) return;
    for (const tile of dirty) {
      if (this.uploadedBytes + TILE_BYTES > PAINT.uploadBytesPerFrame) break;
      this.texture.addLayerUpdate(tile);
      dirty.delete(tile);
      this.uploadedBytes += TILE_BYTES;
    }
    this.texture.needsUpdate = true;
  }

  /** TSL: the paint at world xz as the floor needs it. Uniform sizes keep one shader for all levels. */
  shade(world: Vec2Node, relief: boolean): PaintNodes {
    const px = world.mul(this.ppm);
    const tile = floor(px.div(TILE_INNER)).max(vec2(0, 0));
    const uv = px.sub(tile.mul(TILE_INNER)).add(1).div(TILE_TEXELS);
    const layer = int(tile.y.mul(this.cols).add(tile.x));
    const stored = texture(this.texture, uv).depth(layer);
    const thrown = texture(this.age.texture, world.div(this.world));
    return shadePaint({
      world,
      color: stored.rgb,
      distance: stored.a.sub(0.5).mul(2 * PAINT_EDGE),
      age: float(this.now).sub(thrown.r),
      direction: thrown.gb,
      grain: paintGrain(),
      relief,
    });
  }

  /** Metres from the outline, positive inside paint. For tests and tools. */
  distanceAt(x: number, z: number): number {
    return (this.tiles.read(x, z)[3] / 255 - 0.5) * 2 * PAINT_EDGE;
  }

  colorAt(x: number, z: number): [number, number, number] {
    const [r, g, b] = this.tiles.read(x, z);
    return [r, g, b];
  }

  ageAt(x: number, z: number, time: number): number {
    return this.age.at(x, z, time);
  }

  dispose(): void {
    this.queue.length = 0;
    this.texture.dispose();
    this.age.dispose();
  }
}
