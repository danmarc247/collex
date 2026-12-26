/**
 * Tinting of scanned PBR sets so they sit inside the palette.
 *
 * The source colour maps range from nearly black (dark plastic) to nearly white (linoleum).
 * Instead of editing files, each set is normalised in the material: the colour map is divided
 * by its own mean colour (measured once at runtime from a 16 x 16 downscale) and multiplied by a
 * target tint. Detail and variation survive; the average lands on the tint.
 */
import { mix, texture, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node, Vec3Node } from '../fx';

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const meanCache = new WeakMap<THREE.Texture, THREE.Color>();

function isDrawableImageSource(image: unknown): image is CanvasImageSource {
  if (!image || typeof image !== 'object') return false;
  if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) return true;
  if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) return true;
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) return true;
  if (typeof OffscreenCanvas !== 'undefined' && image instanceof OffscreenCanvas) return true;
  if (typeof SVGImageElement !== 'undefined' && image instanceof SVGImageElement) return true;
  if (typeof HTMLVideoElement !== 'undefined' && image instanceof HTMLVideoElement) return true;
  return false;
}

function readPrecomputedMean(tex: THREE.Texture): readonly [number, number, number] | null {
  const mean = (tex.userData as { meanColor?: unknown } | undefined)?.meanColor;
  if (
    Array.isArray(mean) &&
    mean.length === 3 &&
    typeof mean[0] === 'number' &&
    typeof mean[1] === 'number' &&
    typeof mean[2] === 'number'
  ) {
    return [mean[0], mean[1], mean[2]];
  }
  return null;
}

/** Mean colour of a texture's image in linear space. Cached per texture. */
export function measureMeanColor(tex: THREE.Texture): THREE.Color {
  const cached = meanCache.get(tex);
  if (cached) return cached;
  const out = new THREE.Color(0.18, 0.18, 0.18);
  const image: unknown = tex.image;
  if (isDrawableImageSource(image) && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (g) {
      g.drawImage(image, 0, 0, 16, 16);
      const data = g.getImageData(0, 0, 16, 16).data;
      let r = 0;
      let gg = 0;
      let b = 0;
      for (let i = 0; i < data.length; i += 4) {
        // Average in linear space so the division below is exact on average.
        r += srgbToLinear((data[i] ?? 0) / 255);
        gg += srgbToLinear((data[i + 1] ?? 0) / 255);
        b += srgbToLinear((data[i + 2] ?? 0) / 255);
      }
      const n = data.length / 4;
      out.setRGB(Math.max(r / n, 0.004), Math.max(gg / n, 0.004), Math.max(b / n, 0.004));
    }
  } else {
    const precomputed = readPrecomputedMean(tex);
    if (precomputed) {
      out.setRGB(
        Math.max(precomputed[0], 0.004),
        Math.max(precomputed[1], 0.004),
        Math.max(precomputed[2], 0.004),
      );
    }
  }
  meanCache.set(tex, out);
  return out;
}

/**
 * Albedo node: `map` sampled at `uv`, normalised by its mean and multiplied by `tint` (linear).
 * `contrast` < 1 flattens the scan toward the tint (1 keeps the scan's own variation).
 */
export function tintedAlbedo(map: THREE.Texture, uv: Vec2Node, tint: THREE.Color, contrast = 1): Vec3Node {
  const mean = measureMeanColor(map);
  const gain = vec3(tint.r / mean.r, tint.g / mean.g, tint.b / mean.b);
  const raw = texture(map, uv).rgb.mul(gain);
  if (contrast === 1) return raw;
  return mix(vec3(tint.r, tint.g, tint.b), raw, contrast);
}
