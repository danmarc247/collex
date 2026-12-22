/**
 * Which level lights get which air effect. Pure selection by light kind, in level order, so the
 * indices stay stable and map back to level.lights for flicker.
 */
import type { Level, LevelLight } from '../../../../sim/level';

type LightKind = LevelLight['kind'];

export const MOTE_KINDS: readonly LightKind[] = ['flood', 'sodium', 'tube', 'sign', 'barrel_fire', 'crt'];

/** Indices into level.lights whose kind is in `kinds`. */
export function pickLights(level: Level, kinds: readonly LightKind[]): number[] {
  const out: number[] = [];
  level.lights.forEach((l, i) => {
    if (kinds.includes(l.kind)) out.push(i);
  });
  return out;
}
