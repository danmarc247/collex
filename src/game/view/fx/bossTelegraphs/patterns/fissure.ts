/** `ground_fissure`: jagged cracks that fork across the floor. */

import type { BossTelegraphSegment } from '../../../../../sim/ai/bossChoreography';
import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { writeJaggedFissurePositions } from '../linePositions';
import { DEG, deterministicSignedNoise, finiteOr, TAU } from '../numbers';
import { type PatternPool, type PatternPoolOptions, placeGroup } from './pool';
import { BOSS_TELEGRAPH_STYLE } from './style.data';
import type { BossTelegraphActivateOptions } from './types';

const MAX_FISSURE_BRANCHES = 10;
const FISSURE_POINTS = 7;

export function createFissurePool({ group, y, resolution }: PatternPoolOptions): PatternPool {
  const style = BOSS_TELEGRAPH_STYLE.fissure;
  const lines: AnimatedMeshLine[] = [];
  const buffers: Float32Array[] = [];
  for (let i = 0; i < MAX_FISSURE_BRANCHES; i++) {
    const buf = new Float32Array(FISSURE_POINTS * 3);
    writeJaggedFissurePositions(buf, FISSURE_POINTS, 0, 0.8, 0, 12.5, y, 1, i, 1);
    const isFork = i % 2 === 1;
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-ground-fissure-${i}`,
      color: isFork ? style.forkColor : style.primaryColor,
      linewidth: isFork ? style.forkWidth : style.primaryWidth,
      worldUnits: true,
      dashed: true,
      dashSize: style.dashSize,
      gapSize: style.gapSize,
      dashSpeed: style.dashSpeed,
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

  /** Draws one crack from start to end; forks are thinner in colour and less jagged. */
  function drawBranch(
    i: number,
    sx: number,
    sz: number,
    ex: number,
    ez: number,
    seed: number,
    isFork: boolean,
  ): void {
    const ml = lines[i];
    const buf = buffers[i];
    if (!ml || !buf) return;
    writeJaggedFissurePositions(buf, FISSURE_POINTS, sx, sz, ex, ez, y, seed, i, isFork ? 0.75 : 1.0);
    ml.setPoints(buf);
    ml.setColor(isFork ? style.forkColor : style.primaryColor);
    ml.line.visible = true;
  }

  function hideFrom(first: number): void {
    for (let i = first; i < MAX_FISSURE_BRANCHES; i++) {
      const ml = lines[i];
      if (ml) ml.line.visible = false;
    }
  }

  /** Cracks exactly where the simulation put them. */
  function drawSegments(segs: readonly BossTelegraphSegment[], ox: number, oz: number, seed: number): void {
    for (let i = 0; i < MAX_FISSURE_BRANCHES; i++) {
      const seg = segs[i];
      if (!seg) {
        const ml = lines[i];
        if (ml) ml.line.visible = false;
        continue;
      }
      drawBranch(
        i,
        seg.startX - ox,
        seg.startZ - oz,
        seg.endX - ox,
        seg.endZ - oz,
        seed,
        seg.widthMeters < 0.7,
      );
    }
  }

  /** Main cracks spread over the cone, each with one fork from its middle. */
  function drawFromSeed(opts: BossTelegraphActivateOptions, seed: number): void {
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(1.5, finiteOr(opts.rangeMeters, style.defaultRange));
    const inner = Math.max(
      0.2,
      Math.min(range - 0.5, finiteOr(opts.innerRadiusMeters, style.defaultInnerRadius)),
    );
    const arcRad = Math.max(0.2, Math.min(TAU, finiteOr(opts.arcRad, style.defaultArcRad)));
    const primaryCount = Math.max(1, Math.min(5, Math.round(finiteOr(opts.subCount, style.defaultSubCount))));
    const halfCone = arcRad * 0.5;
    let idx = 0;

    for (let p = 0; p < primaryCount && idx < MAX_FISSURE_BRANCHES; p++) {
      const t = primaryCount === 1 ? 0 : (p / (primaryCount - 1)) * 2 - 1;
      const jitter = deterministicSignedNoise(seed, p, 99) * 6 * DEG;
      const branchAngle = angle + t * halfCone + jitter;
      const branchLen = range * (0.88 + 0.12 * Math.abs(deterministicSignedNoise(seed, p, 77)));
      const sx = Math.sin(branchAngle) * inner;
      const sz = Math.cos(branchAngle) * inner;
      const ex = Math.sin(branchAngle) * branchLen;
      const ez = Math.cos(branchAngle) * branchLen;
      drawBranch(idx, sx, sz, ex, ez, seed, false);
      idx++;

      if (idx < MAX_FISSURE_BRANCHES) {
        const midDist = branchLen * 0.52;
        const mx = Math.sin(branchAngle) * midDist;
        const mz = Math.cos(branchAngle) * midDist;
        const forkSide = p % 2 === 0 ? 1 : -1;
        const forkAngle =
          branchAngle + forkSide * (24 * DEG + Math.abs(deterministicSignedNoise(seed, p, 55)) * 10 * DEG);
        const forkLen = branchLen * 0.48;
        const fx = mx + Math.sin(forkAngle) * forkLen;
        const fz = mz + Math.cos(forkAngle) * forkLen;
        drawBranch(idx, mx, mz, fx, fz, seed, true);
        idx++;
      }
    }
    hideFrom(idx);
  }

  return {
    group,
    lines,
    configure(opts) {
      const seed = Math.trunc(finiteOr(opts.seed, 1));
      const segs = opts.segments;
      placeGroup(group, opts, 0);
      if (segs && segs.length > 0) {
        drawSegments(segs, finiteOr(opts.originX, 0), finiteOr(opts.originZ, 0), seed);
      } else {
        drawFromSeed(opts, seed);
      }
    },
  };
}
