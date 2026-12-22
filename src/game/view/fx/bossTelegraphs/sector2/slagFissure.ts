/** `slag_fissure`: six jagged molten cracks in a cone. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { S2_SLAG_ORANGE, S2_SODIUM_AMBER } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addSlagFissure: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 6; i++) {
    const spread = ((i - 2.5) / 2.5) * 0.48;
    const pts = new Float32Array(6 * 3);
    for (let s = 0; s < 6; s++) {
      const t = (s + 1) / 6;
      const jitter = (s % 2 === 0 ? 1 : -1) * 0.055 * (1 - t * 0.35);
      const a = spread + jitter;
      pts[s * 3] = Math.sin(a) * t;
      pts[s * 3 + 1] = groundY + 0.014;
      pts[s * 3 + 2] = Math.cos(a) * t;
    }
    const line = createAnimatedMeshLine(pts, {
      color: i % 2 === 0 ? S2_SLAG_ORANGE : S2_SODIUM_AMBER,
      linewidth: 0.12,
      worldUnits: true,
      dashed: true,
      dashSize: 0.34,
      gapSize: 0.16,
      dashSpeed: 3.5,
      opacity: 0.92,
      resolution,
      name: `s2-slag-fissure-${i}`,
    });
    group.add(line.line);
    lines.push(line);
  }
  return lines;
};
