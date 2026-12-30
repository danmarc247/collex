/** Two lamps for the pose: one beside the camera on the face, one behind the boss along its outline. */
import type { PoseLamp } from '../../contracts';
import type { ZonePalette } from '../../view/level/harmony/zonePalettes';
import type { CloseView } from './view';

/** `turn` from the camera around the boss in radians, `away` in metres, `up` as a share of the body. */
const FACE = { turn: -0.75, away: 2.9, up: 1.05, intensity: 15 } as const;
const RIM = { turn: Math.PI - 0.55, away: 2.2, up: 1.1, intensity: 30 } as const;

/** A white Zone is bright enough, and a black body stands out there. `strength` 0 to 1 follows the camera. */
export function poseLamps(
  close: CloseView,
  height: number,
  palette: ZonePalette | undefined,
  strength: number,
): PoseLamp[] {
  if (!palette || palette.pale) return [];
  const lamp = ({ turn, away, up, intensity }: typeof FACE | typeof RIM, color: number): PoseLamp => ({
    x: close.x + Math.sin(close.azimuth + turn) * away,
    y: height * up,
    z: close.z + Math.cos(close.azimuth + turn) * away,
    color,
    intensity: intensity * strength,
  });
  return [lamp(RIM, palette.accent), lamp(FACE, palette.light)];
}
