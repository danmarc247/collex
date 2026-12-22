/** `cobalt_arc_sweep`: crescent of four ribbons with two straight edges. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { buildSectorArcRingPositions } from './arcPositions';
import { S2_COBALT_BRIGHT, S2_COBALT_CYAN, S2_SODIUM_AMBER } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addArcSweep: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.52 + i * 0.16;
    const pts = buildSectorArcRingPositions(r, groundY + i * 0.008, -Math.PI * 0.45, Math.PI * 0.45, 32);
    const line = createAnimatedMeshLine(pts, {
      color: i % 2 === 0 ? S2_COBALT_CYAN : S2_SODIUM_AMBER,
      linewidth: i === 3 ? 0.16 : 0.11,
      worldUnits: true,
      dashed: true,
      dashSize: 0.42,
      gapSize: 0.18,
      dashSpeed: 2.8 + i * 0.35,
      opacity: 0.92,
      resolution,
      name: `s2-arc-sweep-${i}`,
    });
    group.add(line.line);
    lines.push(line);
  }
  const arcEdges = createAnimatedMeshLine(
    new Float32Array([
      Math.sin(-Math.PI * 0.45) * 1.0,
      groundY + 0.01,
      Math.cos(-Math.PI * 0.45) * 1.0,
      0,
      groundY + 0.01,
      0,
      Math.sin(Math.PI * 0.45) * 1.0,
      groundY + 0.01,
      Math.cos(Math.PI * 0.45) * 1.0,
    ]),
    {
      color: S2_COBALT_BRIGHT,
      linewidth: 0.1,
      worldUnits: true,
      dashed: false,
      opacity: 0.88,
      resolution,
      name: 's2-arc-sweep-edges',
    },
  );
  group.add(arcEdges.line);
  lines.push(arcEdges);

  return lines;
};
