/**
 * Paint layer: one canvas texture over the whole level holding every splat ever thrown.
 *
 * World metre (x, z) maps to canvas pixel (x * ppm, z * ppm); the texture is sampled at
 * uv = (x / w, z / h) with flipY off. RGB is paint colour (sRGB), A is coverage. Floor
 * materials read it through `paintSample()`; the texture uploads only when something changed.
 */
import { texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx/tsl';
import { Paint } from '../../../../sim/events';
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
    const g = this.canvas.getContext('2d');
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
