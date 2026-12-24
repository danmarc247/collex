/**
 * WebGPU-native animated mesh lines using `Line2` + `LineGeometry` + `Line2NodeMaterial`.
 *
 * Built for gossamer telemetry filaments, tensile web strands, and directional telegraphs
 * (`MOOD.md` `ref-23` / `ref-34`) with zero GLSL and zero per-frame allocations in `update(time)`.
 */
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { Line2 } from 'three/addons/lines/webgpu/Line2.js';
import {
  abs,
  attribute,
  color,
  float,
  materialColor,
  materialOpacity,
  max,
  mix,
  positionGeometry,
  sin,
  step,
  uniform,
  uv,
  varying,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { MARKER_EDGE } from './markerEdge';

export type MeshLinePoint =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z?: number }
  | readonly [number, number, number];

export type MeshLinePointsInput = readonly MeshLinePoint[] | readonly number[] | Float32Array;

export interface AnimatedMeshLineOptions {
  /** Filament color (`0xffffff` gossamer white by default). */
  color?: THREE.ColorRepresentation;
  /** Line width in pixels (`worldUnits: false`) or world units (`worldUnits: true`). */
  linewidth?: number;
  /** Size `linewidth` in world units instead of screen pixels. Default `false`. */
  worldUnits?: boolean;
  /**
   * Width in metres of a dark line on both sides, outside `linewidth`, so the line reads on every
   * ground. Only with `worldUnits`; default `MARKER_EDGE.beside`, `0` switches it off.
   */
  edge?: number;
  /** Enable dashed rendering. Default `true`. */
  dashed?: boolean;
  /** Dash scale multiplier. Default `1`. */
  dashScale?: number;
  /** Dash segment length. Default `0.35`. */
  dashSize?: number;
  /** Gap length between dashes. Default `0.18`. */
  gapSize?: number;
  /** Initial dash offset. Default `0`. */
  dashOffset?: number;
  /** Dash progression speed in dash-units per second during `update(time)`. Default `0.85`. */
  dashSpeed?: number;
  /** Normalized reveal progress along the polyline `[0, 1]`. Default `1`. */
  progress?: number;
  /** Subtle luminous wave amplitude along the filament (`0` disables pulse). Default `0`. */
  pulseAmplitude?: number;
  /** Pulse angular frequency multiplier in `update(time)`. Default `2.4`. */
  pulseSpeed?: number;
  /** Line opacity `[0, 1]`. Default `1`. */
  opacity?: number;
  /** Enable `Line2NodeMaterial` viewport-mip transparency path. Default `false`. */
  transparent?: boolean;
  /** Write to the depth buffer. Default `!transparent`. */
  depthWrite?: boolean;
  /** Enable alpha-to-coverage antialiasing. Default `true`. */
  alphaToCoverage?: boolean;
  /** Initial viewport resolution `[width, height]` in pixels for raycasting bounds. */
  resolution?: readonly [number, number];
  /** Optional per-vertex RGB colors (`[r, g, b, ...]`, matching vertex count). */
  vertexColors?: Float32Array | readonly number[];
  /** Optional object name for debugging. */
  name?: string;
}

export interface AnimatedMeshLineUniforms {
  readonly time: THREE.UniformNode<'float'>;
  readonly dashOffset: THREE.UniformNode<'float'>;
  readonly progress: THREE.UniformNode<'float'>;
  readonly totalLength: THREE.UniformNode<'float'>;
  readonly pulseAmplitude: THREE.UniformNode<'float'>;
  readonly pulseSpeed: THREE.UniformNode<'float'>;
}

export interface AnimatedMeshLine {
  readonly line: Line2;
  readonly geometry: LineGeometry;
  readonly material: THREE.Line2NodeMaterial;
  readonly resolution: THREE.Vector2;
  readonly uniforms: AnimatedMeshLineUniforms;
  readonly totalLength: number;
  readonly disposed: boolean;
  /** Advances dash offset and pulse phase deterministically for elapsed `time` (seconds). */
  update(time: number): void;
  /** Updates the TSL reveal progress uniform clamped to `[0, 1]`. */
  setProgress(progress: number): void;
  /** Updates the polyline color without allocating a new material. */
  setColor(color: THREE.ColorRepresentation): void;
  /** Replaces polyline vertices (and optional RGB vertex colors) and recomputes distances. */
  setPoints(points: MeshLinePointsInput, vertexColors?: Float32Array | readonly number[]): void;
  /** Updates stored viewport resolution with zero allocations. */
  resize(width: number, height: number): void;
  /** Detaches from parent and disposes geometry and material (idempotent). */
  dispose(): void;
}

interface Line2Internal extends Line2 {
  _resolution?: THREE.Vector2;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

function toFlatPositions(points: MeshLinePointsInput): Float32Array {
  if (points instanceof Float32Array) {
    if (points.length < 6 || points.length % 3 !== 0) {
      throw new RangeError(
        `createAnimatedMeshLine requires at least 2 3D vertices (Float32Array length multiple of 3, >= 6); got ${points.length}`,
      );
    }
    return points;
  }

  if (points.length === 0) {
    throw new RangeError('createAnimatedMeshLine requires at least 2 points; got 0');
  }

  if (typeof points[0] === 'number') {
    const nums = points as readonly number[];
    if (nums.length < 6 || nums.length % 3 !== 0) {
      throw new RangeError(
        `createAnimatedMeshLine requires at least 2 3D vertices (flat array length multiple of 3, >= 6); got ${nums.length}`,
      );
    }
    const out = new Float32Array(nums.length);
    for (let i = 0; i < nums.length; i++) {
      out[i] = nums[i] ?? 0;
    }
    return out;
  }

  const pts = points as readonly MeshLinePoint[];
  if (pts.length < 2) {
    throw new RangeError(`createAnimatedMeshLine requires at least 2 points; got ${pts.length}`);
  }

  const out = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!p) continue;
    const base = i * 3;
    if (Array.isArray(p)) {
      out[base] = p[0] ?? 0;
      out[base + 1] = p[1] ?? 0;
      out[base + 2] = p[2] ?? 0;
    } else {
      const v = p as { readonly x: number; readonly y: number; readonly z?: number };
      out[base] = v.x;
      out[base + 1] = v.y;
      out[base + 2] = v.z ?? 0;
    }
  }
  return out;
}

function toFloat32Colors(colors: Float32Array | readonly number[]): Float32Array {
  return colors instanceof Float32Array ? colors : Float32Array.from(colors);
}

function readTotalLength(geometry: LineGeometry): number {
  const distEnd = geometry.getAttribute('instanceDistanceEnd');
  if (!distEnd || distEnd.count === 0) return 0;
  return distEnd.getX(distEnd.count - 1);
}

/**
 * Builds an animated WebGPU-native wide polyline using `Line2`, `LineGeometry`,
 * and `Line2NodeMaterial` with TSL-driven dash offset and reveal progress uniforms.
 */
export function createAnimatedMeshLine(
  points: MeshLinePointsInput,
  opts: AnimatedMeshLineOptions = {},
): AnimatedMeshLine {
  const worldUnits = opts.worldUnits ?? false;
  const dashed = opts.dashed ?? true;
  const dashScale = opts.dashScale ?? 1;
  const dashSize = opts.dashSize ?? 0.35;
  const gapSize = opts.gapSize ?? 0.18;
  const baseDashOffset = opts.dashOffset ?? 0;
  const dashSpeed = opts.dashSpeed ?? 0.85;
  const transparent = opts.transparent ?? false;
  const depthWrite = opts.depthWrite ?? !transparent;
  const alphaToCoverage = opts.alphaToCoverage ?? true;
  const linewidth = opts.linewidth ?? (worldUnits ? 0.035 : 1.5);
  const edge = worldUnits ? Math.max(0, opts.edge ?? MARKER_EDGE.beside) : 0;
  const fullWidth = linewidth + edge * 2;
  const hasVertexColors = opts.vertexColors !== undefined;

  const uTime = uniform(0);
  const uDashOffset = uniform(baseDashOffset);
  const uProgress = uniform(clamp01(opts.progress ?? 1));
  const uTotalLength = uniform(1);
  const uPulseAmplitude = uniform(Math.max(0, opts.pulseAmplitude ?? 0));
  const uPulseSpeed = uniform(opts.pulseSpeed ?? 2.4);

  const geometry = new LineGeometry();
  geometry.setPositions(toFlatPositions(points));
  if (opts.vertexColors !== undefined) {
    geometry.setColors(toFloat32Colors(opts.vertexColors));
  }

  const distAlongLine = positionGeometry.y
    .lessThan(0.5)
    .select(
      float(attribute('instanceDistanceStart', 'float')),
      float(attribute('instanceDistanceEnd', 'float')),
    );
  const vLineProgress = varying(distAlongLine.div(uTotalLength), 'vMeshLineProgress');
  const pulseWave = sin(uTime.mul(uPulseSpeed).sub(vLineProgress.mul(Math.PI * 2))).mul(uPulseAmplitude);

  const material = new THREE.Line2NodeMaterial({
    color: opts.color ?? 0xffffff,
    linewidth: fullWidth,
    worldUnits,
    dashed,
    scale: dashScale,
    dashSize,
    gapSize,
    dashOffset: baseDashOffset,
    opacity: opts.opacity ?? 1,
    transparent,
    depthWrite,
    alphaToCoverage,
    vertexColors: hasVertexColors,
  });
  material.name = opts.name ? `${opts.name}-material` : 'animated-mesh-line-material';
  material.offsetNode = uDashOffset;
  material.maskNode = uProgress.greaterThan(0.0).and(vLineProgress.lessThanEqual(uProgress.add(0.0005)));
  // uv.x runs from -1 to 1 across the line.
  const across = abs(uv().x);
  // A uniform: as a constant, each width of line would be a shader of its own.
  const uInner = uniform(linewidth / fullWidth);
  const beside = step(uInner, across);
  // A pale core, because a red line on dim red paint has nothing else to stand out with.
  const core = edge > 0 ? step(across, uInner.mul(MARKER_EDGE.coreWidth)) : float(0);
  const bright = mix(materialColor, vec3(1), core.mul(MARKER_EDGE.coreShare)).mul(float(1).add(pulseWave));
  material.colorNode = edge > 0 ? mix(bright, color(MARKER_EDGE.color), beside) : bright;
  // Bright paint would shine through a dark line that is not fully opaque.
  if (edge > 0) material.opacityNode = max(materialOpacity, beside);

  const line = new Line2(geometry, material);
  line.name = opts.name ?? 'animated-mesh-line';
  line.computeLineDistances();

  let length = readTotalLength(geometry);
  uTotalLength.value = Math.max(1e-4, length);

  const resolution = new THREE.Vector2(opts.resolution?.[0] ?? 0, opts.resolution?.[1] ?? 0);
  (line as Line2Internal)._resolution?.copy(resolution);

  let isDisposed = false;

  const uniforms: AnimatedMeshLineUniforms = {
    time: uTime,
    dashOffset: uDashOffset,
    progress: uProgress,
    totalLength: uTotalLength,
    pulseAmplitude: uPulseAmplitude,
    pulseSpeed: uPulseSpeed,
  };

  return {
    line,
    geometry,
    material,
    resolution,
    uniforms,
    get totalLength() {
      return length;
    },
    get disposed() {
      return isDisposed;
    },
    update(time: number) {
      if (isDisposed) return;
      const offset = baseDashOffset + time * dashSpeed;
      uTime.value = time;
      uDashOffset.value = offset;
      material.dashOffset = offset;
    },
    setProgress(progress: number) {
      if (isDisposed) return;
      uProgress.value = clamp01(progress);
    },
    setColor(color: THREE.ColorRepresentation) {
      if (isDisposed) return;
      material.color.set(color);
    },
    setPoints(nextPoints: MeshLinePointsInput, vertexColors?: Float32Array | readonly number[]) {
      if (isDisposed) return;
      geometry.setPositions(toFlatPositions(nextPoints));
      if (vertexColors !== undefined) {
        geometry.setColors(toFloat32Colors(vertexColors));
      }
      line.computeLineDistances();
      length = readTotalLength(geometry);
      uTotalLength.value = Math.max(1e-4, length);
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      const w = Number.isFinite(width) ? Math.max(0, width) : 0;
      const h = Number.isFinite(height) ? Math.max(0, height) : 0;
      resolution.set(w, h);
      (line as Line2Internal)._resolution?.set(w, h);
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      line.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
