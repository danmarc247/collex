/** Map icons under the fog: full colour in view, dim and without colour on cells that are only remembered. */

import { worldToHex } from '../../../sim/core';
import type { MinimapDot } from '../state';
import { drawIcon, drawMark, type IconKind, iconColorFor } from './icons';
import type { FogLayer } from './staticLayer';
import type { MapTokens } from './tokens';

/** Opacity of an icon on a remembered cell. */
const REMEMBERED_ALPHA = 0.45;

type Fog = Pick<FogLayer, 'isVisible'>;
type Spot = { readonly x: number; readonly z: number };

function remembered(fog: Fog, at: Spot): boolean {
  const c = worldToHex(at.x, at.z);
  return !fog.isVisible(c.col, c.row);
}

function dimmed(g: CanvasRenderingContext2D, draw: () => void): void {
  const before = g.globalAlpha;
  g.globalAlpha = before * REMEMBERED_ALPHA;
  draw();
  g.globalAlpha = before;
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
): void {
  if (remembered(fog, at)) dimmed(g, () => drawIcon(g, kind, x, y, k, tokens.neutral));
  else drawIcon(g, kind, x, y, k, iconColorFor(kind, tokens));
}

/** The same for the plain marks that replace the icons at high decay. */
export function drawFogMark(
  g: CanvasRenderingContext2D,
  fog: Fog,
  dot: MinimapDot,
  x: number,
  y: number,
  tokens: MapTokens,
): void {
  if (remembered(fog, dot))
    dimmed(g, () => drawMark(g, dot, x, y, { ...tokens, waypoint: tokens.neutral, danger: tokens.neutral }));
  else drawMark(g, dot, x, y, tokens);
}
