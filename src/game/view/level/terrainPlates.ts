/** Expand the Blender moulds once. Chunk generation only translates them and sets wall height. */
import { HEX_APOTHEM, HEX_EDGE_NX, HEX_EDGE_NZ, HEX_R } from '../../../sim/core';
import { plate } from '../atmosphere';

const tile = plate('deck');
export const deckFaces = tile.index;
export const deckX = Array.from({ length: 6 }, (_, i) => (tile.xyz[3 * i] as number) * HEX_APOTHEM);
export const deckZ = Array.from({ length: 6 }, (_, i) => (tile.xyz[3 * i + 2] as number) * HEX_R);

function panels(key: 'joint' | 'fold' | 'plain') {
  const { xyz, index } = plate(key);
  return Array.from({ length: 6 }, (_, d) => {
    const ax = deckX[d] as number,
      az = deckZ[d] as number;
    const bx = deckX[(d + 1) % 6] as number,
      bz = deckZ[(d + 1) % 6] as number;
    const nx = HEX_EDGE_NX[d] as number,
      nz = HEX_EDGE_NZ[d] as number;
    const vertices = [];
    for (let k = 0; k < xyz.length; k += 12) {
      const dx = ((xyz[k + 3] as number) - (xyz[k] as number)) * HEX_R;
      const dz = (xyz[k + 5] as number) - (xyz[k + 2] as number);
      const length = Math.hypot(dx, dz);
      const xNormal = (nx * dx - nz * dz) / length,
        zNormal = (nz * dx + nx * dz) / length;
      for (let j = k; j < k + 12; j += 3) {
        const u = xyz[j] as number,
          v = xyz[j + 1] as number,
          depth = xyz[j + 2] as number;
        vertices.push({
          x: bx + (ax - bx) * u + depth * nx,
          z: bz + (az - bz) * u + depth * nz,
          u,
          v,
          xNormal,
          zNormal,
        });
      }
    }
    return { vertices, index };
  });
}
const profiles = [panels('plain'), panels('joint'), panels('fold')];
export function wallPanel(col: number, row: number, d: number) {
  const seam = (col * 11 + row * 7 + d * 3) & 15;
  const profile = profiles[seam === 0 ? 1 : seam === 1 ? 2 : 0];
  const panel = profile?.[d];
  if (!panel) throw new Error('Invalid hex face');
  return panel;
}
