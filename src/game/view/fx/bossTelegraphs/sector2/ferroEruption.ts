/** `ferrofluid_eruption`: three growing rings and eight spikes. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { TAU } from '../numbers';
import { buildSectorArcRingPositions } from './arcPositions';
import { S2_COBALT_BRIGHT, S2_COBALT_CYAN, S2_FERRO_VIOLET } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addFerroEruption: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 3; i++) {
    const r = 0.42 + i * 0.29;
    const pts = buildSectorArcRingPositions(r, groundY + i * 0.008, 0, TAU, 40);
    const ring = createAnimatedMeshLine(pts, {
      color: i === 1 ? S2_COBALT_BRIGHT : S2_COBALT_CYAN,
      linewidth: i === 2 ? 0.15 : 0.1,
      worldUnits: true,
      dashed: true,
      dashSize: 0.36,
      gapSize: 0.2,
      dashSpeed: 2.6 + i * 0.4,
      opacity: 0.9,
      resolution,
      name: `s2-ferro-ring-${i}`,
    });
    group.add(ring.line);
    lines.push(ring);
  }
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * TAU;
    const line = createAnimatedMeshLine(
      new Float32Array([
        Math.sin(theta) * 0.25,
        groundY + 0.012,
        Math.cos(theta) * 0.25,
        Math.sin(theta) * 1.05,
        groundY + 0.012,
        Math.cos(theta) * 1.05,
      ]),
      {
        color: S2_FERRO_VIOLET,
        linewidth: 0.09,
        worldUnits: true,
        dashed: true,
        dashSize: 0.25,
        gapSize: 0.14,
        dashSpeed: 3.4,
        opacity: 0.88,
        resolution,
        name: `s2-ferro-spike-${i}`,
      },
    );
    group.add(line.line);
    lines.push(line);
  }
  return lines;
};
