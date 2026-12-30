/**
 * Wear darkens a floor or lightens it, a little more in one colour than in another. These factors bring the mean
 * colour of every floor and wall back to that of build 131, so that no Zone drifts towards another. Measured with
 * tests/browser/fixtures/surfacePatch.ts; after a change to the wear table surfaceWear.browser.test.ts says which
 * row is off: multiply it by (old mean / new mean).
 */
import type { TilesetId } from '../tilesets';

type Rgb = readonly [number, number, number];

export const WEAR_BALANCE: Readonly<Record<TilesetId, { readonly floor: Rgb; readonly wall: Rgb }>> = {
  projection_sanctuary: { floor: [0.8251, 0.8234, 0.8354], wall: [0.9233, 0.9573, 0.9688] },
  hub_foundry: { floor: [0.8557, 0.8797, 0.8977], wall: [0.9862, 0.9754, 0.9411] },
  hub_gallery: { floor: [0.8933, 0.8977, 0.8933], wall: [0.9798, 0.9737, 0.987] },
  hub_bleach: { floor: [1.0151, 1.0151, 1.0146], wall: [1.0122, 1.0121, 1.0118] },
  hub_collapse: { floor: [0.9004, 0.8968, 0.8892], wall: [0.753, 0.7585, 0.7928] },
  corroded_noir: { floor: [0.5935, 0.6033, 0.6229], wall: [1.0929, 1.1062, 1.1117] },
  subdeck_media: { floor: [0.9129, 0.931, 0.9432], wall: [0.9839, 0.9687, 0.9647] },
  sodium_lightbox: { floor: [1.0053, 1.0172, 1.0305], wall: [1.0046, 0.931, 0.9301] },
  ferrofluid_forge: { floor: [0.6756, 0.7247, 0.7631], wall: [0.9721, 0.9614, 0.9373] },
  splintered_web: { floor: [0.7749, 0.7952, 0.8299], wall: [0.7638, 0.7672, 0.7759] },
  bloom_gallery: { floor: [0.8863, 0.8959, 0.8515], wall: [0.9815, 0.9736, 0.9939] },
  white_void: { floor: [1.0392, 1.04, 1.0359], wall: [1.0217, 1.0226, 1.0212] },
  astrolabe_abyss: { floor: [0.7446, 0.7324, 0.7396], wall: [0.9636, 0.9655, 0.9702] },
  synaptic_cortex: { floor: [0.9138, 0.938, 1.0028], wall: [0.8264, 0.8436, 0.9037] },
  schematic_vellum: { floor: [1.0231, 1.0231, 1.0234], wall: [1.0173, 1.0173, 1.0171] },
  amber_dew: { floor: [1.1029, 1.11, 1.0885], wall: [0.9339, 0.9598, 0.9826] },
  cyanotype_vault: { floor: [1.4361, 1.3385, 1.1874], wall: [0.9608, 0.9512, 0.9456] },
  triptych_monolith: { floor: [0.7543, 0.754, 0.7541], wall: [0.953, 0.9529, 0.954] },
  polarized_prism: { floor: [0.9842, 1.0058, 1.0046], wall: [1.0033, 0.9928, 0.9975] },
  frost_monolith: { floor: [1.0404, 1.0359, 1.0305], wall: [1.0171, 1.0153, 1.0136] },
  wet_room_finale: { floor: [0.9025, 0.9, 0.9011], wall: [0.8086, 0.7953, 0.8105] },
};
