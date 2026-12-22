/**
 * What happens where a wall stands between the camera and the player. A trial for the owner:
 * `?walls=outline`, `?walls=cut` or `?walls=cut-hidden` in the address, or the button in the debug
 * panel; by default hidden actors and attacks get outlines.
 */
export const WALL_VISIBILITY = ['solid', 'outline', 'cut', 'cut-hidden'] as const;
export type WallVisibility = (typeof WALL_VISIBILITY)[number];

export function wallVisibilityFrom(search: string): WallVisibility {
  const asked = new URLSearchParams(search).get('walls');
  return WALL_VISIBILITY.find((m) => m === asked) ?? 'outline';
}

let mode: WallVisibility | null = null;

export function wallVisibility(): WallVisibility {
  mode ??= wallVisibilityFrom(globalThis.window?.location?.search ?? '');
  return mode;
}

/** Switches while the game runs; the views follow in the next frame. */
export function setWallVisibility(next: WallVisibility): void {
  mode = next;
}

export const cutsWalls = (m: WallVisibility): boolean => m === 'cut' || m === 'cut-hidden';
