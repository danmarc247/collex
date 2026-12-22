/** `magnetic_vortex`: rings that pull inwards and four spiral arms. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { TAU } from '../numbers';
import { buildSectorArcRingPositions } from './arcPositions';
import { S2_COBALT_BRIGHT, S2_COBALT_CYAN, S2_FERRO_VIOLET } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addMagneticVortex: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 3; i++) {
    const r = 0.36 + i * 0.32;
    const pts = buildSectorArcRingPositions(r, groundY + 0.01, 0, TAU, 44);
    const ring = createAnimatedMeshLine(pts, {
      color: i === 0 ? S2_COBALT_BRIGHT : S2_FERRO_VIOLET,
      linewidth: 0.12,
      worldUnits: true,
      dashed: true,
      dashSize: 0.4,
      gapSize: 0.22,
      dashSpeed: -(3.2 + i * 0.4),
      opacity: 0.9,
      resolution,
      name: `s2-vortex-ring-${i}`,
    });
    group.add(ring.line);
    lines.push(ring);
  }
  for (let i = 0; i < 4; i++) {
    const baseAngle = (i / 4) * TAU;
    const spiral = new Float32Array(18 * 3);
    for (let s = 0; s < 18; s++) {
      const t = s / 17;
      const r = 1.0 - t * 0.78;
      const a = baseAngle + t * 1.4;
      spiral[s * 3] = Math.sin(a) * r;
      spiral[s * 3 + 1] = groundY + 0.015;
      spiral[s * 3 + 2] = Math.cos(a) * r;
    }
    const line = createAnimatedMeshLine(spiral, {
      color: S2_COBALT_CYAN,
      linewidth: 0.09,
      worldUnits: true,
      dashed: true,
      dashSize: 0.24,
      gapSize: 0.14,
      dashSpeed: 3.6,
      opacity: 0.86,
      resolution,
      name: `s2-vortex-arm-${i}`,
    });
    group.add(line.line);
    lines.push(line);
  }
  return lines;
};
