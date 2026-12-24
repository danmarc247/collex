/** What the Debug view says about the landmark and the light walls of a level. */
import type { Level } from '../../../../sim/level';
import { resolveTileset } from '../tilesets';
import { resolveLandmarkGlb, resolveLandmarkPlacement } from './landmarkAnchor';
import { resolveLightWalls } from './lightWall';

export function landmarkLines(level: Level): string[] {
  const tileset = resolveTileset(level);
  const glb = resolveLandmarkGlb(level, tileset)?.split('/').pop() ?? 'none';
  const at = resolveLandmarkPlacement(level);
  const walls = resolveLightWalls(level, tileset.id).map(
    (w) =>
      `LIGHT WALL room ${w.room}, ${w.side} side, ${w.width.toFixed(1)} m wide, ${w.kind}, world(${w.x.toFixed(1)}, ${w.z.toFixed(1)})`,
  );
  return [
    `LANDMARK ${glb}${at ? `, world(${at.x.toFixed(1)}, ${at.z.toFixed(1)})` : ''}`,
    ...(walls.length ? walls : ['LIGHT WALL none']),
  ];
}
