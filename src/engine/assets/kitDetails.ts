import type { SurfaceId } from './manifest';

/** The prop and station shader samples just the colour channel of these three sets. */
export const KIT_DETAILS = {
  rust: 'rust',
  plywood: 'plywood',
  plastic: 'plastic_dark',
} as const satisfies Record<string, SurfaceId>;
