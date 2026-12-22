/** `piercing_lance`: narrow lock-on beams, each a white core in a crimson rail. */

import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { writeBeamPositions } from '../linePositions';
import { finiteOr } from '../numbers';
import { lineCount, type PatternPool, type PatternPoolOptions, placeGroup } from './pool';
import { BOSS_TELEGRAPH_STYLE } from './style.data';

const MAX_LANCE_RAYS = 3;
const LANCE_RAY_POINTS = 4;

export function createLancePool({ group, y, resolution }: PatternPoolOptions): PatternPool {
  const style = BOSS_TELEGRAPH_STYLE.lance;
  const cores: AnimatedMeshLine[] = [];
  const rails: AnimatedMeshLine[] = [];
  const lines: AnimatedMeshLine[] = [];
  const buffers: Float32Array[] = [];
  for (let i = 0; i < MAX_LANCE_RAYS; i++) {
    const buf = new Float32Array(LANCE_RAY_POINTS * 3);
    writeBeamPositions(buf, LANCE_RAY_POINTS, 0, style.defaultRange, y);

    const core = createAnimatedMeshLine(buf, {
      name: `boss-lance-core-${i}`,
      color: style.coreColor,
      linewidth: style.coreWidth,
      worldUnits: true,
      dashed: false,
      dashSpeed: 0,
      pulseAmplitude: style.pulseAmplitude,
      pulseSpeed: style.pulseSpeed,
      opacity: style.coreOpacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    core.line.visible = false;

    const rail = createAnimatedMeshLine(buf, {
      name: `boss-lance-rail-${i}`,
      color: style.railColor,
      linewidth: style.railWidth,
      worldUnits: true,
      dashed: true,
      dashSize: style.dashSize,
      gapSize: style.gapSize,
      dashSpeed: style.dashSpeed,
      pulseAmplitude: style.pulseAmplitude * 0.5,
      pulseSpeed: style.pulseSpeed,
      opacity: style.railOpacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    rail.line.visible = false;

    group.add(rail.line, core.line);
    cores.push(core);
    rails.push(rail);
    lines.push(core, rail);
    buffers.push(buf);
  }

  return {
    group,
    lines,
    configure(opts) {
      const ox = finiteOr(opts.originX, 0);
      const oz = finiteOr(opts.originZ, 0);
      const angle = finiteOr(opts.angle, 0);
      const range = Math.max(1.0, finiteOr(opts.rangeMeters, style.defaultRange));
      const segs = opts.segments;
      const count = lineCount(opts, MAX_LANCE_RAYS, style.defaultSubCount);
      placeGroup(group, opts, 0);

      for (let i = 0; i < MAX_LANCE_RAYS; i++) {
        const core = cores[i];
        const rail = rails[i];
        const buf = buffers[i];
        if (!core || !rail || !buf) continue;
        if (i >= count) {
          core.line.visible = false;
          rail.line.visible = false;
          continue;
        }
        const seg = segs?.[i];
        const offsetIndex = i - (count - 1) / 2;
        const rayAngle = seg ? seg.angle : angle + offsetIndex * style.spreadStepRad;
        const rayLen = seg ? Math.max(1.0, Math.hypot(seg.endX - seg.startX, seg.endZ - seg.startZ)) : range;
        const sx = seg ? seg.startX - ox : 0;
        const sz = seg ? seg.startZ - oz : 0;

        writeBeamPositions(buf, LANCE_RAY_POINTS, rayAngle, rayLen, y);
        if (sx !== 0 || sz !== 0) {
          for (let k = 0; k < LANCE_RAY_POINTS; k++) {
            const base = k * 3;
            buf[base] = (buf[base] ?? 0) + sx;
            buf[base + 2] = (buf[base + 2] ?? 0) + sz;
          }
        }
        core.setPoints(buf);
        rail.setPoints(buf);
        core.line.visible = true;
        rail.line.visible = true;
      }
    },
  };
}
