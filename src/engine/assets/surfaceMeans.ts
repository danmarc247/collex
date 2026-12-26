import type { SurfaceId } from './manifest';

/**
 * Precomputed linear-space RGB mean colours for each surface's colour map (measured from a
 * 16x16 downscale matching `measureMeanColor`). Used when a surface is streamed as a GPU-compressed
 * `.ktx2` (`THREE.CompressedTexture`), whose `.image` is `{ width, height }` rather than a
 * `CanvasImageSource` readable by `CanvasRenderingContext2D.drawImage`.
 */
export const SURFACE_MEAN_COLORS: Readonly<Record<SurfaceId, readonly [number, number, number]>> = {
  asphalt: [0.18127, 0.18124, 0.18126],
  concrete_floor: [0.35092, 0.30544, 0.23324],
  concrete_wall: [0.11419, 0.10443, 0.09559],
  metal_floor: [0.96942, 0.95305, 0.91455],
  rust: [0.20611, 0.39478, 0.46357],
  linoleum: [0.63575, 0.58125, 0.5286],
  plywood: [0.62361, 0.37547, 0.16306],
  plastic_dark: [0.004, 0.004, 0.004],
  ph_antiskid: [0.22947, 0.14187, 0.08423],
  ph_metal_plate: [0.02102, 0.04694, 0.07033],
  ph_concrete_damaged: [0.07362, 0.05429, 0.0335],
  ph_concrete_tiles: [0.12979, 0.11874, 0.10401],
  ph_cracked_concrete: [0.18095, 0.13677, 0.0932],
  ph_hangar_concrete: [0.03121, 0.02724, 0.02376],
  ph_painted_concrete: [0.07946, 0.06673, 0.04786],
  ph_rough_concrete: [0.46858, 0.45072, 0.32474],
  ph_rusty_metal: [0.09432, 0.0589, 0.04092],
  ph_slate: [0.02098, 0.01146, 0.01141],
  forge_amber_resin: [0.03827, 0.01639, 0.004],
  forge_drafting_vellum: [0.8306, 0.81998, 0.78985],
  ph_extra_metal_grate_rusty: [0.21482, 0.08258, 0.0293],
  ph_extra_ribbed_concrete_wall: [0.08842, 0.07308, 0.05038],
  ph_extra_clean_asphalt: [0.05446, 0.05841, 0.05749],
  forge_prism_crystal: [0.10728, 0.01287, 0.02872],
  ph_b5_concrete_wall_007: [0.24779, 0.21662, 0.14986],
  acg_b6_concrete033: [0.07555, 0.06897, 0.05067],
  ph_b7_chipped_concrete: [0.2411, 0.20364, 0.16249],
};
