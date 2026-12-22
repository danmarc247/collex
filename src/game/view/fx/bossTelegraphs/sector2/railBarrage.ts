/** `rail_barrage`: five impact marks, each with a lane from the boss. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { TAU } from '../numbers';
import { buildSectorArcRingPositions } from './arcPositions';
import { S2_COBALT_BRIGHT, S2_COBALT_CYAN, S2_SODIUM_AMBER } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addRailBarrage: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  const barrageNodes: ReadonlyArray<readonly [number, number]> = [
    [-0.34, 0.52],
    [0.34, 0.52],
    [0, 0.74],
    [-0.26, 0.92],
    [0.26, 0.92],
  ];
  for (let i = 0; i < barrageNodes.length; i++) {
    const node = barrageNodes[i];
    if (!node) continue;
    const [nx, nz] = node;
    const ringPts = buildSectorArcRingPositions(0.16, groundY + 0.016, 0, TAU, 24);
    for (let p = 0; p < ringPts.length; p += 3) {
      ringPts[p] = (ringPts[p] ?? 0) + nx;
      ringPts[p + 2] = (ringPts[p + 2] ?? 0) + nz;
    }
    const reticle = createAnimatedMeshLine(ringPts, {
      color: i === 2 ? S2_SODIUM_AMBER : S2_COBALT_CYAN,
      linewidth: 0.11,
      worldUnits: true,
      dashed: true,
      dashSize: 0.22,
      gapSize: 0.12,
      dashSpeed: 3.8,
      opacity: 0.94,
      resolution,
      name: `s2-rail-reticle-${i}`,
    });
    group.add(reticle.line);
    lines.push(reticle);

    const lane = createAnimatedMeshLine(
      new Float32Array([0, groundY + 0.012, 0.1, nx, groundY + 0.012, nz]),
      {
        color: S2_COBALT_BRIGHT,
        linewidth: 0.075,
        worldUnits: true,
        dashed: true,
        dashSize: 0.28,
        gapSize: 0.16,
        dashSpeed: 4.2,
        opacity: 0.78,
        resolution,
        name: `s2-rail-lane-${i}`,
      },
    );
    group.add(lane.line);
    lines.push(lane);
  }
  return lines;
};
