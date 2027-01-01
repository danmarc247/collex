/** The two sheets that all weapons share, loaded once and let go with the last material that uses them. */
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../../engine/quality';
import { entryTexture } from '../../entryAssets';

export interface ArsenalMaps {
  /** Colour with wear, dirt and the shade of the hollows. */
  readonly color: THREE.Texture;
  /** Red and green: tangent normal, blue: roughness up to 0.86, and 1 on a lamp. */
  readonly relief: THREE.Texture;
}

/** 512 pixels per tile on the lighter tiers. */
const compact = (tier: TierName): boolean => tier !== 'high' && tier !== 'ultra';

export const arsenalFiles = (tier: TierName): readonly [color: string, relief: string] => {
  const size = compact(tier) ? '_mid' : '';
  return [`assets/field/arsenal_color${size}.webp`, `assets/field/arsenal_relief${size}.webp`];
};

let current: TierName = 'high';
/** Call before the first material is made. */
export function setArsenalTier(tier: TierName): void {
  current = tier;
}

let shared: ArsenalMaps | null = null;
let holders = 0;

function load(file: string): THREE.Texture {
  const map = entryTexture(`${import.meta.env.BASE_URL}${file}`);
  // As in glTF: the first row of the picture is v = 0.
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}

/** Null where there is no document to load pictures with: the material then draws the plain paints. */
export function arsenalMaps(holder: THREE.Material): ArsenalMaps | null {
  if (typeof document === 'undefined' || !document.createElementNS) return null;
  if (!shared) {
    const [color, relief] = arsenalFiles(current);
    shared = { color: load(color), relief: load(relief) };
    shared.color.colorSpace = THREE.SRGBColorSpace;
  }
  const maps = shared;
  holders++;
  const release = () => {
    holder.removeEventListener('dispose', release);
    if (--holders > 0) return;
    maps.color.dispose();
    maps.relief.dispose();
    shared = null;
  };
  holder.addEventListener('dispose', release);
  return maps;
}
