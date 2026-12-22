/** `sodium_crucible_beam`: two sodium rails and a white centre line. */

import { PAL } from '../../fx-tuning';
import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { S2_SODIUM_AMBER } from './colours.data';
import type { PatternBuilder } from './patternBuilder';

export const addSodiumBeam: PatternBuilder = (group, groundY, resolution) => {
  const lines: AnimatedMeshLine[] = [];
  const beamOffsets = [-0.22, 0, 0.22] as const;
  for (let i = 0; i < beamOffsets.length; i++) {
    const lat = beamOffsets[i] ?? 0;
    const line = createAnimatedMeshLine(
      new Float32Array([lat, groundY + 0.015, 0.1, lat, groundY + 0.015, 1.0]),
      {
        color: i === 1 ? PAL.white : S2_SODIUM_AMBER,
        linewidth: i === 1 ? 0.14 : 0.11,
        worldUnits: true,
        dashed: i !== 1,
        dashSize: 0.45,
        gapSize: 0.18,
        dashSpeed: 4.5,
        opacity: 0.94,
        resolution,
        name: `s2-sodium-beam-${i}`,
      },
    );
    group.add(line.line);
    lines.push(line);
  }
  return lines;
};
