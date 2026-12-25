/**
 * Paint layer: one canvas texture over the whole level holding every splat ever thrown.
 *
 * World metre (x, z) maps to canvas pixel (x * ppm, z * ppm); the texture is sampled at
 * uv = (x / w, z / h) with flipY off. RGB is paint colour (sRGB), A is coverage. Floor
 * materials read it through `paintSample()`; the texture uploads only when something changed.
 */
import { texture, uniform } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx';
import { HEX_R, hexToWorld } from '../../../../sim/core';
import { Paint } from '../../../../sim/world/events';
import { PAINT } from '../tuning';
import { type BrushStamps, createBrushStamps, drawFoam, drawSplat, type SplatShape } from './brushes';

export interface DirtyRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class PaintLayer {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  /** Pixels per metre. */
  readonly ppm: number;
  /** True when the canvas changed since the last upload. */
  dirty = false;
  /** Pixel bounding box of modifications since the last `flush()`. */
  readonly dirtyRect: DirtyRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Count of splats and foams drawn. */
  marks = 0;
  private readonly g: CanvasRenderingContext2D;
  private readonly stamps: BrushStamps;
  private readonly worldSize: UniformNode<'vec2', THREE.Vector2>;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.worldSize = uniform(new THREE.Vector2(w, h));
    // Cap dynamic paint canvas at 512px per side (1 MB RGBA vs 4 MB at 1024px) to cut per-combat
    // texture re-upload bandwidth by 4x while preserving smooth linear-filtered floor paint.
    const maxDim = Math.min(PAINT.maxSize, 512);
    this.ppm = Math.min(PAINT.pixelsPerMetre, maxDim / Math.max(w, h));
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(4, Math.ceil(w * this.ppm));
    this.canvas.height = Math.max(4, Math.ceil(h * this.ppm));
    // Combat copies this canvas into a texture after every dirty frame. CPU raster avoids
    // a synchronous GPU raster flush on the first burst of splats in Chromium.
    const g = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('paint layer: 2D canvas unavailable');
    this.g = g;
    this.stamps = createBrushStamps(PAINT.colors);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.name = 'level-paint';
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = false;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
  }

  private expandDirty(cx: number, cy: number, radiusPx: number): void {
    const pad = Math.ceil(radiusPx) + 2;
    const x0 = Math.max(0, Math.floor(cx) - pad);
    const y0 = Math.max(0, Math.floor(cy) - pad);
    const x1 = Math.min(this.canvas.width, Math.ceil(cx) + pad);
    const y1 = Math.min(this.canvas.height, Math.ceil(cy) + pad);
    if (!this.dirty) {
      this.dirtyRect.x0 = x0;
      this.dirtyRect.y0 = y0;
      this.dirtyRect.x1 = x1;
      this.dirtyRect.y1 = y1;
    } else {
      if (x0 < this.dirtyRect.x0) this.dirtyRect.x0 = x0;
      if (y0 < this.dirtyRect.y0) this.dirtyRect.y0 = y0;
      if (x1 > this.dirtyRect.x1) this.dirtyRect.x1 = x1;
      if (y1 > this.dirtyRect.y1) this.dirtyRect.y1 = y1;
    }
    this.dirty = true;
  }

  splat(shape: SplatShape, paint: number): void {
    if (paint === Paint.NONE) return;
    const hex = PAINT.colors[paint] ?? 0xffffff;
    drawSplat(this.g, this.ppm, shape, hex, this.stamps);
    const reachPx = Math.max(shape.radius * this.ppm, 1.5) * 3.5 + shape.streak * this.ppm;
    this.expandDirty(shape.x * this.ppm, shape.z * this.ppm, reachPx);
    this.marks++;
  }

  /** Concentric hexes soften the outer three pixels without a canvas-wide filter. */
  erase(col: number, row: number): void {
    const p = hexToWorld(col, row);
    const g = this.g;
    const radius = HEX_R * 1.1 * this.ppm;
    const feather = Math.min(3, radius * 0.8);
    g.save();
    g.translate(p.x * this.ppm, p.z * this.ppm);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (let i = 0; i < 4; i++) {
      const r = radius - (feather * i) / 3;
      g.globalAlpha = 1 / (4 - i);
      g.beginPath();
      for (let j = 0; j < 6; j++) {
        const a = ((j + 0.5) * Math.PI) / 3;
        g.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      g.closePath();
      g.fill();
    }
    g.restore();
    this.expandDirty(p.x * this.ppm, p.z * this.ppm, radius);
  }

  foam(x: number, z: number): void {
    drawFoam(this.g, this.ppm, x, z, PAINT.colors[Paint.FOAM] ?? 0x9aa1a6, this.stamps);
    this.expandDirty(x * this.ppm, z * this.ppm, 1.6 * this.ppm);
    this.marks++;
  }

  /** Uploads the canvas if it changed. Call once per frame. */
  flush(): void {
    if (!this.dirty) return;
    this.texture.needsUpdate = true;
    this.dirty = false;
    this.dirtyRect.x0 = 0;
    this.dirtyRect.y0 = 0;
    this.dirtyRect.x1 = 0;
    this.dirtyRect.y1 = 0;
  }

  /** TSL: paint RGBA at world xz. Uses a uniform world size so ShaderKeeper reuses shaders across map sizes. */
  sample(world: Vec2Node) {
    return texture(this.texture, world.div(this.worldSize));
  }

  dispose(): void {
    this.stamps.dispose();
    this.texture.dispose();
    this.canvas.width = 1;
    this.canvas.height = 1;
  }
}
