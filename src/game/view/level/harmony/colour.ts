/** Lightness and chroma as the eye sees them (OKLab), for sorting finishes and for the palette tests. */
import type * as THREE from 'three/webgpu';

function lab(c: THREE.Color): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);
  const m = Math.cbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);
  const s = Math.cbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** 0 for black, 1 for white. */
export const lightnessOf = (c: THREE.Color): number => lab(c)[0];

/** 0 for grey; the red of an attack warning has about 0.25. */
export const chromaOf = (c: THREE.Color): number => Math.hypot(lab(c)[1], lab(c)[2]);
