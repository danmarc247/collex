/** Writes arcs, rings, beams and jagged cracks into existing point buffers. */

import { deterministicSignedNoise, TAU } from './numbers';

export function writeArcPositions(
  buf: Float32Array,
  pointCount: number,
  radius: number,
  arcRad: number,
  y: number,
): void {
  const halfArc = arcRad * 0.5;
  const denom = Math.max(1, pointCount - 1);
  for (let i = 0; i < pointCount; i++) {
    const theta = -halfArc + (arcRad * i) / denom;
    const base = i * 3;
    buf[base] = Math.sin(theta) * radius;
    buf[base + 1] = y;
    buf[base + 2] = Math.cos(theta) * radius;
  }
}

export function writeRingPositions(buf: Float32Array, sides: number, radius: number, y: number): void {
  for (let i = 0; i <= sides; i++) {
    const theta = (TAU * (i % sides)) / sides;
    const base = i * 3;
    buf[base] = Math.sin(theta) * radius;
    buf[base + 1] = y;
    buf[base + 2] = Math.cos(theta) * radius;
  }
}

export function writeBeamPositions(
  buf: Float32Array,
  pointCount: number,
  angle: number,
  length: number,
  y: number,
): void {
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  const denom = Math.max(1, pointCount - 1);
  for (let i = 0; i < pointCount; i++) {
    const dist = (length * i) / denom;
    const base = i * 3;
    buf[base] = dx * dist;
    buf[base + 1] = y;
    buf[base + 2] = dz * dist;
  }
}

export function writeJaggedFissurePositions(
  buf: Float32Array,
  pointCount: number,
  sx: number,
  sz: number,
  ex: number,
  ez: number,
  y: number,
  seed: number,
  branchIdx: number,
  jitterScale: number,
): void {
  const dx = ex - sx;
  const dz = ez - sz;
  const len = Math.hypot(dx, dz);
  const invLen = len > 1e-5 ? 1 / len : 0;
  const px = -dz * invLen;
  const pz = dx * invLen;
  const denom = Math.max(1, pointCount - 1);
  const amp = Math.min(0.65, Math.max(0.14, len * 0.06)) * jitterScale;

  for (let i = 0; i < pointCount; i++) {
    const t = i / denom;
    const envelope = Math.sin(t * Math.PI);
    const zig = i % 2 === 0 ? -1 : 1;
    const jitter =
      i === 0 || i === pointCount - 1
        ? 0
        : (zig * 0.55 + deterministicSignedNoise(seed, branchIdx, i) * 0.45) * amp * envelope;
    const base = i * 3;
    buf[base] = sx + dx * t + px * jitter;
    buf[base + 1] = y;
    buf[base + 2] = sz + dz * t + pz * jitter;
  }
}
