/** `cleave_sweep`: wide crimson arc ribbons in front of the boss. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { writeArcPositions } from '../linePositions';
import { finiteOr, TAU } from '../numbers';
import { lineCount, type PatternPool, type PatternPoolOptions, placeGroup } from './pool';
import { BOSS_TELEGRAPH_STYLE } from './style.data';

const MAX_CLEAVE_RIBBONS = 5;
const CLEAVE_ARC_POINTS = 37;

export function createCleavePool({ group, y, resolution }: PatternPoolOptions): PatternPool {
  const style = BOSS_TELEGRAPH_STYLE.cleave;
  const lines: AnimatedMeshLine[] = [];
  const buffers: Float32Array[] = [];
  for (let i = 0; i < MAX_CLEAVE_RIBBONS; i++) {
    const buf = new Float32Array(CLEAVE_ARC_POINTS * 3);
    const radius = 2.5 + i * 0.7;
    writeArcPositions(buf, CLEAVE_ARC_POINTS, radius, style.defaultArcRad, y);
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-cleave-ribbon-${i}`,
      color: i === MAX_CLEAVE_RIBBONS - 1 ? style.edgeColor : style.color,
      linewidth: style.linewidth * (0.82 + 0.06 * i),
      worldUnits: true,
      dashed: true,
      dashSize: style.dashSize,
      gapSize: style.gapSize,
      dashSpeed: style.dashSpeed * (i % 2 === 0 ? 1 : -0.85),
      pulseAmplitude: style.pulseAmplitude,
      pulseSpeed: style.pulseSpeed,
      opacity: style.opacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    ml.line.visible = false;
    group.add(ml.line);
    lines.push(ml);
    buffers.push(buf);
  }

  return {
    group,
    lines,
    configure(opts) {
      const range = Math.max(0.5, finiteOr(opts.rangeMeters, style.defaultRange));
      const arcRad = Math.max(0.1, Math.min(TAU, finiteOr(opts.arcRad, style.defaultArcRad)));
      const segs = opts.segments;
      const count = lineCount(opts, MAX_CLEAVE_RIBBONS, style.defaultSubCount);
      placeGroup(group, opts, finiteOr(opts.angle, 0));

      for (let i = 0; i < MAX_CLEAVE_RIBBONS; i++) {
        const ml = lines[i];
        const buf = buffers[i];
        if (!ml || !buf) continue;
        if (i >= count) {
          ml.line.visible = false;
          continue;
        }
        const seg = segs?.[i];
        const fraction = count === 1 ? 1 : 0.48 + (0.52 * i) / (count - 1);
        const radius = seg ? Math.max(0.4, seg.radiusMeters) : range * fraction;
        const segArc = seg ? Math.max(0.1, Math.min(TAU, seg.arcRad)) : arcRad;
        writeArcPositions(buf, CLEAVE_ARC_POINTS, radius, segArc, y);
        ml.setPoints(buf);
        ml.setColor(i === count - 1 ? style.edgeColor : style.color);
        ml.line.visible = true;
      }
    },
  };
}
