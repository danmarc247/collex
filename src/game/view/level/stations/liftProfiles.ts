import type { TilesetId } from '../../../../shared/tilesets';

// Rise of each rib above its bolted foot, in local order --, -+, +-, ++.
// The last arm is broken in the Blender casting and keeps its exposed wires.
type Lift = {
  heights: readonly [number, number, number, number];
  shape: 'press' | 'fan' | 'fin' | 'coil' | 'recess';
};
const lifts: Partial<Record<TilesetId, Lift>> = {
  sodium_lightbox: { shape: 'press', heights: [2.7, 1.3, 2.7, 1.3] },
  ferrofluid_forge: { shape: 'press', heights: [2.8, 1.7, 1.7, 2.8] },
  amber_dew: { shape: 'press', heights: [1.6, 2.4, 2.4, 1.6] },
  bloom_gallery: { shape: 'fan', heights: [2.8, 1.8, 2.8, 1.8] },
  triptych_monolith: { shape: 'fan', heights: [2.9, 1.1, 2.1, 1.1] },
  polarized_prism: { shape: 'fan', heights: [1.9, 2.5, 2.7, 1.1] },
  white_void: { shape: 'fin', heights: [2.8, 0.9, 2.8, 0.9] },
  schematic_vellum: { shape: 'fin', heights: [2.5, 1.9, 1.4, 0.9] },
  frost_monolith: { shape: 'fin', heights: [2.9, 1.4, 2.1, 1.8] },
  splintered_web: { shape: 'coil', heights: [2.8, 1.4, 2.2, 0.9] },
  astrolabe_abyss: { shape: 'coil', heights: [2.1, 2.1, 2.1, 2.1] },
  synaptic_cortex: { shape: 'coil', heights: [2.8, 2.3, 1.6, 1.1] },
  wet_room_finale: { shape: 'recess', heights: [0.64, 0.41, 0.64, 0.41] },
};

/** Shape one static casting before its normals, UVs and bounds are built. */
export function liftProfile(id?: TilesetId) {
  const lift = id && lifts[id];
  if (!lift) return;
  return (positions: Float32Array) => {
    for (let i = 0; i < positions.length; i += 3) {
      const y = positions[i + 1] as number;
      if (y <= 0.36) continue;
      const x = positions[i] as number,
        z = positions[i + 2] as number;
      const side = Math.sign(x),
        end = Math.sign(z);
      const rib = side < 0 ? (end < 0 ? 0 : 1) : end < 0 ? 2 : 3;
      const t = (y - 0.36) / 2.92;
      positions[i + 1] = 0.36 + t * lift.heights[rib];
      // The factory uprights turn in at the top. Unbend them before
      // forming the gallery fan or the two vertical blades of the Void.
      const bend = Math.max(0, t - 0.65);
      const sweep = bend * bend * 4.2;
      if (lift.shape === 'coil') {
        const angle = t * t * 0.68;
        const c = Math.cos(angle),
          s = Math.sin(angle);
        const inset = 1 - 0.19 * Math.sin(Math.PI * t) * Math.min(1, (1 - t) * 10);
        positions[i] = (x * c - z * s) * inset;
        positions[i + 2] = (x * s + z * c) * inset;
      } else if (lift.shape === 'press') {
        positions[i] = x + side * sweep;
        positions[i + 2] = z - end * Math.max(0, t - 0.53) * 0.94;
      } else if (lift.shape === 'fan') {
        positions[i] = x + side * (sweep + 0.52 * t * t - 0.46 * t);
        positions[i + 2] = z - end * t * 0.43;
      } else {
        positions[i] = x + side * (sweep - 0.08 * t);
        positions[i + 2] = z + end * (sweep - 0.08 * t);
      }
    }
  };
}
