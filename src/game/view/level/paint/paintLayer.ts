/**
 * Paint layer: one canvas texture over the whole level holding every splat ever thrown.
 *
 * World metre (x, z) maps to canvas pixel (x * ppm, z * ppm); the texture is sampled at
 * uv = (x / w, z / h) with flipY off. RGB is paint colour (sRGB), A is coverage. Floor
 * materials read it through `paintSample()`; the texture uploads only when something changed.
 */
import { texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx';
import { HEX_R, hexToWorld } from '../../../../sim/core';
import { Paint } from '../../../../sim/world/events';
import { PAINT } from '../tuning';
import { drawFoam, drawSplat, type SplatShape } from './brushes';

export class PaintLayer {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  /** Pixels per metre. */
  readonly ppm: number;
  /** True when the canvas changed since the last upload. */
  dirty = false;
  /** Count of splats and foams drawn. */
  marks = 0;
  private readonly g: CanvasRenderingContext2D;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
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

  splat(shape: SplatShape, paint: number): void {
    if (paint === Paint.NONE) return;
    const hex = PAINT.colors[paint] ?? 0xffffff;
    drawSplat(this.g, this.ppm, shape, hex);
    this.dirty = true;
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
    this.dirty = true;
  }

  foam(x: number, z: number): void {
    drawFoam(this.g, this.ppm, x, z, PAINT.colors[Paint.FOAM] ?? 0x9aa1a6);
    this.dirty = true;
    this.marks++;
  }

  /** Uploads the canvas if it changed. Call once per frame. */
  flush(): void {
    if (!this.dirty) return;
    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  /** TSL: paint RGBA at world xz. */
  sample(world: Vec2Node) {
    return texture(this.texture, world.div(vec2(this.w, this.h)));
  }

  dispose(): void {
    this.texture.dispose();
    this.canvas.width = 1;
    this.canvas.height = 1;
  }
}
