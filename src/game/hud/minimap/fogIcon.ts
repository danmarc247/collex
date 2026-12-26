/** Map icons under the fog: full colour in view, dim and without colour on cells that are only remembered. */

import { worldToHex } from '../../../sim/core';
import type { MinimapDot } from '../state';
import { drawGuidedHalo, drawIcon, drawMark, type IconKind, iconColorFor } from './icons';

export { drawGuidedHalo };

import type { FogLayer } from './staticLayer';
import type { MapTokens } from './tokens';

/** Opacity of an icon on a remembered cell. */
const REMEMBERED_ALPHA = 0.45;

type Fog = Pick<FogLayer, 'isVisible'>;
type Spot = { readonly x: number; readonly z: number };

const hexScratch = { col: 0, row: 0 };
let cachedTokens: MapTokens | null = null;
let cachedMutedTokens: MapTokens | null = null;

function mutedTokens(tokens: MapTokens): MapTokens {
  if (cachedTokens === tokens && cachedMutedTokens) return cachedMutedTokens;
  cachedTokens = tokens;
  cachedMutedTokens = { ...tokens, waypoint: tokens.neutral, danger: tokens.neutral };
  return cachedMutedTokens;
}

function isRemembered(fog: Fog, at: Spot, visible?: boolean): boolean {
  if (visible !== undefined) return !visible;
  worldToHex(at.x, at.z, hexScratch);
  return !fog.isVisible(hexScratch.col, hexScratch.row);
}

/** Draws the icon of a thing at `at` (world) on canvas point (x, y). */
export function drawFogIcon(
  g: CanvasRenderingContext2D,
  fog: Fog,
  kind: IconKind,
  at: Spot,
  x: number,
  y: number,
  k: number,
  tokens: MapTokens,
  visible?: boolean,
): void {
  if (isRemembered(fog, at, visible)) {
    const before = g.globalAlpha;
    g.globalAlpha = before * REMEMBERED_ALPHA;
    drawIcon(g, kind, x, y, k, tokens.neutral);
    g.globalAlpha = before;
  } else {
    drawIcon(g, kind, x, y, k, iconColorFor(kind, tokens));
  }
}

/** The same for the plain marks that replace the icons at high decay. */
export function drawFogMark(
  g: CanvasRenderingContext2D,
  fog: Fog,
  dot: MinimapDot,
  x: number,
  y: number,
  tokens: MapTokens,
  visible?: boolean,
): void {
  if (isRemembered(fog, dot, visible)) {
    const before = g.globalAlpha;
    g.globalAlpha = before * REMEMBERED_ALPHA;
    drawMark(g, dot, x, y, mutedTokens(tokens));
    g.globalAlpha = before;
  } else {
    drawMark(g, dot, x, y, tokens);
  }
}
