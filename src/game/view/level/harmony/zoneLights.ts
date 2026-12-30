/** The lamps of a level in the hues of its Zone. The simulation keeps its own list; only the picture changes. */
import type { Level, LevelLight } from '../../../../sim/level';
import type { ZonePalette } from './zonePalettes';

type LightKind = LevelLight['kind'];

/** Lamps that light a room take `light`, signs, screens and beacons take `accent`. Fire is no lamp. */
const HUE: Readonly<Record<LightKind, 'light' | 'accent' | null>> = {
  tube: 'light',
  flood: 'light',
  sodium: 'light',
  sign: 'accent',
  crt: 'accent',
  emergency: 'accent',
  barrel_fire: null,
};

export const isNeon = (kind: LightKind): boolean => HUE[kind] !== null;

export function zoneLights(level: Level, palette: ZonePalette): Level {
  return {
    ...level,
    lights: level.lights.map((l) => {
      const hue = HUE[l.kind];
      return hue ? { ...l, color: palette[hue] } : l;
    }),
  };
}
