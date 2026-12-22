/** `halo_charge`: concentric pulsing charge rings around the boss core. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { writeRingPositions } from '../linePositions';
import { finiteOr } from '../numbers';
import { lineCount, type PatternPool, type PatternPoolOptions, placeGroup } from './pool';
import { BOSS_TELEGRAPH_STYLE } from './style.data';

const MAX_HALO_RINGS = 4;
const HALO_RING_SIDES = [8, 12, 16, 24] as const;

export function createHaloPool({ group, y, resolution }: PatternPoolOptions): PatternPool {
  const style = BOSS_TELEGRAPH_STYLE.halo;
  const lines: AnimatedMeshLine[] = [];
  const buffers: Float32Array[] = [];
  for (let i = 0; i < MAX_HALO_RINGS; i++) {
    const sides = HALO_RING_SIDES[i] ?? 16;
    const buf = new Float32Array((sides + 1) * 3);
    const radius = style.defaultInnerRadius + i * 1.4;
    writeRingPositions(buf, sides, radius, y);
    const isInner = i < 2;
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-halo-ring-${i}`,
      color: isInner ? style.innerColor : style.outerColor,
      linewidth: style.linewidth * (isInner ? 0.95 : 1.15),
      worldUnits: true,
      dashed: true,
      dashSize: style.dashSize,
      gapSize: style.gapSize,
      dashSpeed: style.dashSpeed * (i % 2 === 0 ? 1 : -1),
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
      const outerRadius = Math.max(1.0, finiteOr(opts.rangeMeters, style.defaultOuterRadius));
      const innerRadius = Math.max(
        0.4,
        Math.min(outerRadius - 0.25, finiteOr(opts.innerRadiusMeters, style.defaultInnerRadius)),
      );
      const segs = opts.segments;
      const count = lineCount(opts, MAX_HALO_RINGS, style.defaultSubCount);
      placeGroup(group, opts, 0);

      const span = Math.max(0.5, outerRadius - innerRadius);
      for (let i = 0; i < MAX_HALO_RINGS; i++) {
        const ml = lines[i];
        const buf = buffers[i];
        if (!ml || !buf) continue;
        if (i >= count) {
          ml.line.visible = false;
          continue;
        }
        const sides = HALO_RING_SIDES[i] ?? 16;
        const seg = segs?.[i];
        const fraction = count === 1 ? 1 : i / (count - 1);
        const radius = seg ? Math.max(0.4, seg.radiusMeters) : innerRadius + span * fraction;
        writeRingPositions(buf, sides, radius, y);
        ml.setPoints(buf);
        ml.line.rotation.set(0, 0, 0);
        ml.line.scale.setScalar(1);
        ml.line.visible = true;
      }
    },
    /** Neighbouring rings turn in opposite directions and breathe a little. */
    animate(ml, i, time) {
      const dir = i % 2 === 0 ? 1 : -1;
      ml.line.rotation.y = time * dir * (0.55 + i * 0.18);
      const pulse = 1 + Math.sin(time * 7.2 + i * 0.9) * 0.045;
      ml.line.scale.set(pulse, 1, pulse);
    },
  };
}
