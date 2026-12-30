import type { SurfaceId } from './manifest';

/** The prop and station shader samples just the colour channel of these two sets. */
export const KIT_DETAILS = {
  rust: 'rust',
  plastic: 'plastic_dark',
} as const satisfies Record<string, SurfaceId>;
