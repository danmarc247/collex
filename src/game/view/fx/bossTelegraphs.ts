/**
 * WebGPU-native End Boss Telegraph & Choreography FX Renderer (`ref-66`).
 *
 * Renders reusable, toggleable 3D telegraph primitives for all 4 End Boss choreography patterns
 * (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`) using `createAnimatedMeshLine`
 * (`Line2NodeMaterial`, zero GLSL, zero per-frame allocations in `update(time)`).
 */
import * as THREE from 'three/webgpu';
import type {
  BossAttackInstance,
  BossPatternId,
  BossTelegraphSegment,
  Sector1BossPatternId,
  Sector1BossTelegraph,
  Sector1HazardZone,
} from '../../../sim/ai/bossChoreography';
import type {
  LiveBossAttackTelegraph,
  PhaseShiftRingTelegraph,
  Sector1ZoneBossId,
  Sector2CapstonePatternId,
} from '../../../sim/systems/bossChoreography';
import { PAL, TELEGRAPH } from './fx-tuning';
import { type AnimatedMeshLine, createAnimatedMeshLine } from './meshLines';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const MAX_CLEAVE_RIBBONS = 5;
const CLEAVE_ARC_POINTS = 37;

const MAX_HALO_RINGS = 4;
const HALO_RING_SIDES = [8, 12, 16, 24] as const;

const MAX_LANCE_RAYS = 3;
const LANCE_RAY_POINTS = 4;

const MAX_FISSURE_BRANCHES = 10;
const FISSURE_POINTS = 7;

export const BOSS_TELEGRAPH_PATTERNS: readonly BossPatternId[] = [
  'cleave_sweep',
  'halo_charge',
  'piercing_lance',
  'ground_fissure',
] as const;

export const BOSS_TELEGRAPH_STYLE = {
  cleave: {
    color: PAL.crimson,
    edgeColor: 0xff2442,
    linewidth: 0.25,
    dashSize: 0.72,
    gapSize: 0.16,
    dashSpeed: 2.6,
    pulseAmplitude: 0.24,
    pulseSpeed: 5.5,
    opacity: 0.92,
    defaultArcRad: 210 * DEG,
    defaultRange: 5.2,
    defaultSubCount: 3,
  },
  halo: {
    innerColor: PAL.cyan,
    outerColor: PAL.crimson,
    linewidth: 0.14,
    dashSize: 0.48,
    gapSize: 0.14,
    dashSpeed: 1.85,
    pulseAmplitude: 0.32,
    pulseSpeed: 7.2,
    opacity: 0.9,
    defaultInnerRadius: 1.6,
    defaultOuterRadius: 6.4,
    defaultSubCount: 2,
    coreY: 2.05,
  },
  lance: {
    coreColor: PAL.white,
    railColor: PAL.crimson,
    coreWidth: 0.08,
    railWidth: 0.2,
    dashSize: 0.9,
    gapSize: 0.32,
    dashSpeed: 4.8,
    pulseAmplitude: 0.35,
    pulseSpeed: 10.0,
    coreOpacity: 0.98,
    railOpacity: 0.78,
    defaultRange: 18.0,
    defaultSubCount: 1,
    spreadStepRad: 14 * DEG,
    lanceY: 1.25,
  },
  fissure: {
    primaryColor: PAL.cyan,
    forkColor: PAL.blue,
    primaryWidth: 0.14,
    forkWidth: 0.095,
    dashSize: 0.52,
    gapSize: 0.14,
    dashSpeed: 3.4,
    pulseAmplitude: 0.38,
    pulseSpeed: 8.8,
    opacity: 0.94,
    defaultArcRad: 135 * DEG,
    defaultInnerRadius: 0.8,
    defaultRange: 12.5,
    defaultSubCount: 3,
  },
} as const;

export interface BossTelegraphRendererOptions {
  /** Initial viewport resolution `[width, height]` in pixels for `Line2` raycasting/sizing. */
  readonly resolution?: readonly [number, number];
  /** Vertical elevation (m) for ground-plane telegraphs (`cleave_sweep`, `ground_fissure`). Default `TELEGRAPH.lift`. */
  readonly groundY?: number;
  /** Vertical elevation (m) for `halo_charge` concentric core rings. Default `2.05`. */
  readonly coreY?: number;
  /** Vertical elevation (m) for `piercing_lance` lock-on beam lines. Default `1.25`. */
  readonly lanceY?: number;
}

export interface BossTelegraphActivateOptions {
  /** Boss world origin X (m). Default `0`. */
  readonly originX?: number;
  /** Boss world origin Z (m). Default `0`. */
  readonly originZ?: number;
  /** Facing / aim angle in radians (`0` = `+Z`, `Math.atan2(dx, dz)`). Default `0`. */
  readonly angle?: number;
  /** Pattern reach / outer radius / beam length (m). */
  readonly rangeMeters?: number;
  /** Inner safe radius (m) for `halo_charge` / `ground_fissure`. */
  readonly innerRadiusMeters?: number;
  /** Angular width in radians for `cleave_sweep` / `ground_fissure`. */
  readonly arcRad?: number;
  /** Number of sub-elements (ribbons, rings, rays, or primary fissure branches). */
  readonly subCount?: number;
  /** Deterministic seed for jagged `ground_fissure` fracture offsets. Default `1`. */
  readonly seed?: number;
  /** Initial normalized reveal progress `[0, 1]`. Default `1`. */
  readonly progress?: number;
  /** Optional precomputed segments from `BossAttackInstance`. */
  readonly segments?: readonly BossTelegraphSegment[];
}

export interface BossTelegraphRenderer {
  readonly group: THREE.Group;
  readonly patternGroups: Readonly<Record<BossPatternId, THREE.Group>>;
  readonly lines: readonly AnimatedMeshLine[];
  readonly activePattern: BossPatternId | null;
  readonly isActive: boolean;
  readonly disposed: boolean;
  readonly progress: number;
  /** Activates one telegraph pattern and hides the other three. */
  activate(pattern: BossPatternId, opts?: BossTelegraphActivateOptions): void;
  /** Syncs the renderer with a `BossAttackInstance` from `src/sim/ai/bossChoreography.ts` (or clears if `null`). */
  syncAttack(attack: BossAttackInstance | null, progress?: number): void;
  /** Updates reveal progress `[0, 1]` on the currently active pattern's lines. */
  setProgress(progress: number): void;
  /** Explicitly toggles visibility of a pattern group. */
  setPatternVisible(pattern: BossPatternId, visible: boolean): void;
  /** Returns all pooled `AnimatedMeshLine` primitives for a pattern (or all patterns). */
  getPatternLines(pattern: BossPatternId): readonly AnimatedMeshLine[];
  /** Hides all telegraph patterns and resets active state cleanly. */
  clear(): void;
  /** Advances active telegraph animations deterministically with zero allocations. */
  update(time: number): void;
  /** Updates viewport resolution across all pooled `Line2` primitives with zero allocations. */
  resize(width: number, height: number): void;
  /** Detaches from parent and disposes all geometry and material resources (idempotent). */
  dispose(): void;
}

const finiteOr = (value: number | undefined, fallback: number): number =>
  value !== undefined && Number.isFinite(value) ? value : fallback;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** Deterministic signed hash in `[-1, 1]` for jagged fracture offsets (zero allocations). */
function deterministicSignedNoise(seed: number, branchIdx: number, stepIdx: number): number {
  let h = (seed | 0) ^ Math.imul(branchIdx + 1, 0x9e3779b1) ^ Math.imul(stepIdx + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}

function writeArcPositions(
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

function writeRingPositions(buf: Float32Array, sides: number, radius: number, y: number): void {
  for (let i = 0; i <= sides; i++) {
    const theta = (TAU * (i % sides)) / sides;
    const base = i * 3;
    buf[base] = Math.sin(theta) * radius;
    buf[base + 1] = y;
    buf[base + 2] = Math.cos(theta) * radius;
  }
}

function writeBeamPositions(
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

function writeJaggedFissurePositions(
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

/**
 * Builds the pooled WebGPU-native 3D telegraph renderer for the 4 End Boss choreography patterns
 * (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`).
 */
export function createBossTelegraphRenderer(
  options: BossTelegraphRendererOptions = {},
): BossTelegraphRenderer {
  const groundY = finiteOr(options.groundY, TELEGRAPH.lift);
  const coreY = finiteOr(options.coreY, BOSS_TELEGRAPH_STYLE.halo.coreY);
  const lanceY = finiteOr(options.lanceY, BOSS_TELEGRAPH_STYLE.lance.lanceY);
  const resolution = options.resolution;

  const group = new THREE.Group();
  group.name = 'boss-telegraphs';

  const cleaveGroup = new THREE.Group();
  cleaveGroup.name = 'boss-telegraph-cleave_sweep';
  cleaveGroup.visible = false;

  const haloGroup = new THREE.Group();
  haloGroup.name = 'boss-telegraph-halo_charge';
  haloGroup.visible = false;

  const lanceGroup = new THREE.Group();
  lanceGroup.name = 'boss-telegraph-piercing_lance';
  lanceGroup.visible = false;

  const fissureGroup = new THREE.Group();
  fissureGroup.name = 'boss-telegraph-ground_fissure';
  fissureGroup.visible = false;

  group.add(cleaveGroup, haloGroup, lanceGroup, fissureGroup);

  const patternGroups: Record<BossPatternId, THREE.Group> = {
    cleave_sweep: cleaveGroup,
    halo_charge: haloGroup,
    piercing_lance: lanceGroup,
    ground_fissure: fissureGroup,
  };

  const allLines: AnimatedMeshLine[] = [];

  // 1. cleave_sweep pool (wide crimson sweeping arc ribbons)
  const cleaveLines: AnimatedMeshLine[] = [];
  const cleaveBuffers: Float32Array[] = [];
  for (let i = 0; i < MAX_CLEAVE_RIBBONS; i++) {
    const buf = new Float32Array(CLEAVE_ARC_POINTS * 3);
    const radius = 2.5 + i * 0.7;
    writeArcPositions(buf, CLEAVE_ARC_POINTS, radius, BOSS_TELEGRAPH_STYLE.cleave.defaultArcRad, groundY);
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-cleave-ribbon-${i}`,
      color:
        i === MAX_CLEAVE_RIBBONS - 1
          ? BOSS_TELEGRAPH_STYLE.cleave.edgeColor
          : BOSS_TELEGRAPH_STYLE.cleave.color,
      linewidth: BOSS_TELEGRAPH_STYLE.cleave.linewidth * (0.82 + 0.06 * i),
      worldUnits: true,
      dashed: true,
      dashSize: BOSS_TELEGRAPH_STYLE.cleave.dashSize,
      gapSize: BOSS_TELEGRAPH_STYLE.cleave.gapSize,
      dashSpeed: BOSS_TELEGRAPH_STYLE.cleave.dashSpeed * (i % 2 === 0 ? 1 : -0.85),
      pulseAmplitude: BOSS_TELEGRAPH_STYLE.cleave.pulseAmplitude,
      pulseSpeed: BOSS_TELEGRAPH_STYLE.cleave.pulseSpeed,
      opacity: BOSS_TELEGRAPH_STYLE.cleave.opacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    ml.line.visible = false;
    cleaveGroup.add(ml.line);
    cleaveLines.push(ml);
    cleaveBuffers.push(buf);
    allLines.push(ml);
  }

  // 2. halo_charge pool (concentric pulsing geometric charge rings around boss core)
  const haloLines: AnimatedMeshLine[] = [];
  const haloBuffers: Float32Array[] = [];
  for (let i = 0; i < MAX_HALO_RINGS; i++) {
    const sides = HALO_RING_SIDES[i] ?? 16;
    const buf = new Float32Array((sides + 1) * 3);
    const radius = BOSS_TELEGRAPH_STYLE.halo.defaultInnerRadius + i * 1.4;
    writeRingPositions(buf, sides, radius, coreY);
    const isInner = i < 2;
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-halo-ring-${i}`,
      color: isInner ? BOSS_TELEGRAPH_STYLE.halo.innerColor : BOSS_TELEGRAPH_STYLE.halo.outerColor,
      linewidth: BOSS_TELEGRAPH_STYLE.halo.linewidth * (isInner ? 0.95 : 1.15),
      worldUnits: true,
      dashed: true,
      dashSize: BOSS_TELEGRAPH_STYLE.halo.dashSize,
      gapSize: BOSS_TELEGRAPH_STYLE.halo.gapSize,
      dashSpeed: BOSS_TELEGRAPH_STYLE.halo.dashSpeed * (i % 2 === 0 ? 1 : -1),
      pulseAmplitude: BOSS_TELEGRAPH_STYLE.halo.pulseAmplitude,
      pulseSpeed: BOSS_TELEGRAPH_STYLE.halo.pulseSpeed,
      opacity: BOSS_TELEGRAPH_STYLE.halo.opacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    ml.line.visible = false;
    haloGroup.add(ml.line);
    haloLines.push(ml);
    haloBuffers.push(buf);
    allLines.push(ml);
  }

  // 3. piercing_lance pool (high-contrast narrow lock-on beam core + crimson framing rail)
  const lanceCoreLines: AnimatedMeshLine[] = [];
  const lanceRailLines: AnimatedMeshLine[] = [];
  const lanceLines: AnimatedMeshLine[] = [];
  const lanceBuffers: Float32Array[] = [];
  for (let i = 0; i < MAX_LANCE_RAYS; i++) {
    const buf = new Float32Array(LANCE_RAY_POINTS * 3);
    writeBeamPositions(buf, LANCE_RAY_POINTS, 0, BOSS_TELEGRAPH_STYLE.lance.defaultRange, lanceY);

    const core = createAnimatedMeshLine(buf, {
      name: `boss-lance-core-${i}`,
      color: BOSS_TELEGRAPH_STYLE.lance.coreColor,
      linewidth: BOSS_TELEGRAPH_STYLE.lance.coreWidth,
      worldUnits: true,
      dashed: false,
      dashSpeed: 0,
      pulseAmplitude: BOSS_TELEGRAPH_STYLE.lance.pulseAmplitude,
      pulseSpeed: BOSS_TELEGRAPH_STYLE.lance.pulseSpeed,
      opacity: BOSS_TELEGRAPH_STYLE.lance.coreOpacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    core.line.visible = false;

    const rail = createAnimatedMeshLine(buf, {
      name: `boss-lance-rail-${i}`,
      color: BOSS_TELEGRAPH_STYLE.lance.railColor,
      linewidth: BOSS_TELEGRAPH_STYLE.lance.railWidth,
      worldUnits: true,
      dashed: true,
      dashSize: BOSS_TELEGRAPH_STYLE.lance.dashSize,
      gapSize: BOSS_TELEGRAPH_STYLE.lance.gapSize,
      dashSpeed: BOSS_TELEGRAPH_STYLE.lance.dashSpeed,
      pulseAmplitude: BOSS_TELEGRAPH_STYLE.lance.pulseAmplitude * 0.5,
      pulseSpeed: BOSS_TELEGRAPH_STYLE.lance.pulseSpeed,
      opacity: BOSS_TELEGRAPH_STYLE.lance.railOpacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    rail.line.visible = false;

    lanceGroup.add(rail.line, core.line);
    lanceCoreLines.push(core);
    lanceRailLines.push(rail);
    lanceLines.push(core, rail);
    lanceBuffers.push(buf);
    allLines.push(core, rail);
  }

  // 4. ground_fissure pool (branching jagged ground fracture filaments)
  const fissureLines: AnimatedMeshLine[] = [];
  const fissureBuffers: Float32Array[] = [];
  for (let i = 0; i < MAX_FISSURE_BRANCHES; i++) {
    const buf = new Float32Array(FISSURE_POINTS * 3);
    writeJaggedFissurePositions(buf, FISSURE_POINTS, 0, 0.8, 0, 12.5, groundY, 1, i, 1);
    const isFork = i % 2 === 1;
    const ml = createAnimatedMeshLine(buf, {
      name: `boss-ground-fissure-${i}`,
      color: isFork ? BOSS_TELEGRAPH_STYLE.fissure.forkColor : BOSS_TELEGRAPH_STYLE.fissure.primaryColor,
      linewidth: isFork ? BOSS_TELEGRAPH_STYLE.fissure.forkWidth : BOSS_TELEGRAPH_STYLE.fissure.primaryWidth,
      worldUnits: true,
      dashed: true,
      dashSize: BOSS_TELEGRAPH_STYLE.fissure.dashSize,
      gapSize: BOSS_TELEGRAPH_STYLE.fissure.gapSize,
      dashSpeed: BOSS_TELEGRAPH_STYLE.fissure.dashSpeed,
      pulseAmplitude: BOSS_TELEGRAPH_STYLE.fissure.pulseAmplitude,
      pulseSpeed: BOSS_TELEGRAPH_STYLE.fissure.pulseSpeed,
      opacity: BOSS_TELEGRAPH_STYLE.fissure.opacity,
      transparent: true,
      depthWrite: false,
      resolution,
    });
    ml.line.visible = false;
    fissureGroup.add(ml.line);
    fissureLines.push(ml);
    fissureBuffers.push(buf);
    allLines.push(ml);
  }

  const patternLinesMap: Record<BossPatternId, readonly AnimatedMeshLine[]> = {
    cleave_sweep: cleaveLines,
    halo_charge: haloLines,
    piercing_lance: lanceLines,
    ground_fissure: fissureLines,
  };

  let currentPattern: BossPatternId | null = null;
  let currentProgress = 1;
  let isDisposed = false;
  let lastSyncedAttackIndex = -1;
  let lastSyncedPattern: BossPatternId | null = null;
  let lastSyncedOriginX = Number.NaN;
  let lastSyncedOriginZ = Number.NaN;
  let lastSyncedAngle = Number.NaN;

  function applyProgressToActiveLines(progressValue: number): void {
    currentProgress = clamp01(progressValue);
    if (currentPattern === 'cleave_sweep') {
      for (let i = 0; i < cleaveLines.length; i++) {
        const ml = cleaveLines[i];
        if (!ml?.line.visible) continue;
        ml.setProgress(currentProgress);
      }
    } else if (currentPattern === 'halo_charge') {
      for (let i = 0; i < haloLines.length; i++) {
        const ml = haloLines[i];
        if (!ml?.line.visible) continue;
        ml.setProgress(currentProgress);
      }
    } else if (currentPattern === 'piercing_lance') {
      for (let i = 0; i < lanceLines.length; i++) {
        const ml = lanceLines[i];
        if (!ml?.line.visible) continue;
        ml.setProgress(currentProgress);
      }
    } else if (currentPattern === 'ground_fissure') {
      for (let i = 0; i < fissureLines.length; i++) {
        const ml = fissureLines[i];
        if (!ml?.line.visible) continue;
        ml.setProgress(currentProgress);
      }
    }
  }

  function hideAll(): void {
    cleaveGroup.visible = false;
    haloGroup.visible = false;
    lanceGroup.visible = false;
    fissureGroup.visible = false;

    for (let i = 0; i < allLines.length; i++) {
      const ml = allLines[i];
      if (ml) ml.line.visible = false;
    }

    currentPattern = null;
    lastSyncedAttackIndex = -1;
    lastSyncedPattern = null;
  }

  function configureCleave(opts: BossTelegraphActivateOptions): void {
    const ox = finiteOr(opts.originX, 0);
    const oz = finiteOr(opts.originZ, 0);
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(0.5, finiteOr(opts.rangeMeters, BOSS_TELEGRAPH_STYLE.cleave.defaultRange));
    const arcRad = Math.max(
      0.1,
      Math.min(TAU, finiteOr(opts.arcRad, BOSS_TELEGRAPH_STYLE.cleave.defaultArcRad)),
    );
    const segs = opts.segments;
    const count = Math.max(
      1,
      Math.min(
        MAX_CLEAVE_RIBBONS,
        segs && segs.length > 0
          ? segs.length
          : Math.round(finiteOr(opts.subCount, BOSS_TELEGRAPH_STYLE.cleave.defaultSubCount)),
      ),
    );

    cleaveGroup.position.set(ox, 0, oz);
    cleaveGroup.rotation.set(0, angle, 0);
    cleaveGroup.visible = true;

    for (let i = 0; i < MAX_CLEAVE_RIBBONS; i++) {
      const ml = cleaveLines[i];
      const buf = cleaveBuffers[i];
      if (!ml || !buf) continue;
      if (i >= count) {
        ml.line.visible = false;
        continue;
      }
      const seg = segs?.[i];
      const fraction = count === 1 ? 1 : 0.48 + (0.52 * i) / (count - 1);
      const radius = seg ? Math.max(0.4, seg.radiusMeters) : range * fraction;
      const segArc = seg ? Math.max(0.1, Math.min(TAU, seg.arcRad)) : arcRad;
      writeArcPositions(buf, CLEAVE_ARC_POINTS, radius, segArc, groundY);
      ml.setPoints(buf);
      ml.setColor(
        i === count - 1 ? BOSS_TELEGRAPH_STYLE.cleave.edgeColor : BOSS_TELEGRAPH_STYLE.cleave.color,
      );
      ml.line.visible = true;
    }
  }

  function configureHalo(opts: BossTelegraphActivateOptions): void {
    const ox = finiteOr(opts.originX, 0);
    const oz = finiteOr(opts.originZ, 0);
    const outerRadius = Math.max(
      1.0,
      finiteOr(opts.rangeMeters, BOSS_TELEGRAPH_STYLE.halo.defaultOuterRadius),
    );
    const innerRadius = Math.max(
      0.4,
      Math.min(
        outerRadius - 0.25,
        finiteOr(opts.innerRadiusMeters, BOSS_TELEGRAPH_STYLE.halo.defaultInnerRadius),
      ),
    );
    const segs = opts.segments;
    const count = Math.max(
      1,
      Math.min(
        MAX_HALO_RINGS,
        segs && segs.length > 0
          ? segs.length
          : Math.round(finiteOr(opts.subCount, BOSS_TELEGRAPH_STYLE.halo.defaultSubCount)),
      ),
    );

    haloGroup.position.set(ox, 0, oz);
    haloGroup.rotation.set(0, 0, 0);
    haloGroup.visible = true;

    const span = Math.max(0.5, outerRadius - innerRadius);
    for (let i = 0; i < MAX_HALO_RINGS; i++) {
      const ml = haloLines[i];
      const buf = haloBuffers[i];
      if (!ml || !buf) continue;
      if (i >= count) {
        ml.line.visible = false;
        continue;
      }
      const sides = HALO_RING_SIDES[i] ?? 16;
      const seg = segs?.[i];
      const fraction = count === 1 ? 1 : i / (count - 1);
      const radius = seg ? Math.max(0.4, seg.radiusMeters) : innerRadius + span * fraction;
      writeRingPositions(buf, sides, radius, coreY);
      ml.setPoints(buf);
      ml.line.rotation.set(0, 0, 0);
      ml.line.scale.setScalar(1);
      ml.line.visible = true;
    }
  }

  function configureLance(opts: BossTelegraphActivateOptions): void {
    const ox = finiteOr(opts.originX, 0);
    const oz = finiteOr(opts.originZ, 0);
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(1.0, finiteOr(opts.rangeMeters, BOSS_TELEGRAPH_STYLE.lance.defaultRange));
    const segs = opts.segments;
    const count = Math.max(
      1,
      Math.min(
        MAX_LANCE_RAYS,
        segs && segs.length > 0
          ? segs.length
          : Math.round(finiteOr(opts.subCount, BOSS_TELEGRAPH_STYLE.lance.defaultSubCount)),
      ),
    );

    lanceGroup.position.set(ox, 0, oz);
    lanceGroup.rotation.set(0, 0, 0);
    lanceGroup.visible = true;

    for (let i = 0; i < MAX_LANCE_RAYS; i++) {
      const core = lanceCoreLines[i];
      const rail = lanceRailLines[i];
      const buf = lanceBuffers[i];
      if (!core || !rail || !buf) continue;
      if (i >= count) {
        core.line.visible = false;
        rail.line.visible = false;
        continue;
      }
      const seg = segs?.[i];
      const offsetIndex = i - (count - 1) / 2;
      const rayAngle = seg ? seg.angle : angle + offsetIndex * BOSS_TELEGRAPH_STYLE.lance.spreadStepRad;
      const rayLen = seg ? Math.max(1.0, Math.hypot(seg.endX - seg.startX, seg.endZ - seg.startZ)) : range;
      const sx = seg ? seg.startX - ox : 0;
      const sz = seg ? seg.startZ - oz : 0;

      writeBeamPositions(buf, LANCE_RAY_POINTS, rayAngle, rayLen, lanceY);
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
  }

  function configureFissure(opts: BossTelegraphActivateOptions): void {
    const ox = finiteOr(opts.originX, 0);
    const oz = finiteOr(opts.originZ, 0);
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(1.5, finiteOr(opts.rangeMeters, BOSS_TELEGRAPH_STYLE.fissure.defaultRange));
    const inner = Math.max(
      0.2,
      Math.min(
        range - 0.5,
        finiteOr(opts.innerRadiusMeters, BOSS_TELEGRAPH_STYLE.fissure.defaultInnerRadius),
      ),
    );
    const arcRad = Math.max(
      0.2,
      Math.min(TAU, finiteOr(opts.arcRad, BOSS_TELEGRAPH_STYLE.fissure.defaultArcRad)),
    );
    const seed = Math.trunc(finiteOr(opts.seed, 1));
    const segs = opts.segments;

    fissureGroup.position.set(ox, 0, oz);
    fissureGroup.rotation.set(0, 0, 0);
    fissureGroup.visible = true;

    let count = 0;
    if (segs && segs.length > 0) {
      count = Math.min(MAX_FISSURE_BRANCHES, segs.length);
      for (let i = 0; i < MAX_FISSURE_BRANCHES; i++) {
        const ml = fissureLines[i];
        const buf = fissureBuffers[i];
        if (!ml || !buf) continue;
        const seg = segs[i];
        if (!seg) {
          ml.line.visible = false;
          continue;
        }
        const isFork = seg.widthMeters < 0.7;
        writeJaggedFissurePositions(
          buf,
          FISSURE_POINTS,
          seg.startX - ox,
          seg.startZ - oz,
          seg.endX - ox,
          seg.endZ - oz,
          groundY,
          seed,
          i,
          isFork ? 0.75 : 1.0,
        );
        ml.setPoints(buf);
        ml.setColor(
          isFork ? BOSS_TELEGRAPH_STYLE.fissure.forkColor : BOSS_TELEGRAPH_STYLE.fissure.primaryColor,
        );
        ml.line.visible = true;
      }
    } else {
      const primaryCount = Math.max(
        1,
        Math.min(5, Math.round(finiteOr(opts.subCount, BOSS_TELEGRAPH_STYLE.fissure.defaultSubCount))),
      );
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

        const primaryLine = fissureLines[idx];
        const primaryBuf = fissureBuffers[idx];
        if (primaryLine && primaryBuf) {
          writeJaggedFissurePositions(primaryBuf, FISSURE_POINTS, sx, sz, ex, ez, groundY, seed, idx, 1.0);
          primaryLine.setPoints(primaryBuf);
          primaryLine.setColor(BOSS_TELEGRAPH_STYLE.fissure.primaryColor);
          primaryLine.line.visible = true;
        }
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

          const forkLine = fissureLines[idx];
          const forkBuf = fissureBuffers[idx];
          if (forkLine && forkBuf) {
            writeJaggedFissurePositions(forkBuf, FISSURE_POINTS, mx, mz, fx, fz, groundY, seed, idx, 0.75);
            forkLine.setPoints(forkBuf);
            forkLine.setColor(BOSS_TELEGRAPH_STYLE.fissure.forkColor);
            forkLine.line.visible = true;
          }
          idx++;
        }
      }

      count = idx;
      for (let i = count; i < MAX_FISSURE_BRANCHES; i++) {
        const ml = fissureLines[i];
        if (ml) ml.line.visible = false;
      }
    }
  }

  return {
    group,
    patternGroups,
    lines: allLines,
    get activePattern() {
      return currentPattern;
    },
    get isActive() {
      return currentPattern !== null;
    },
    get disposed() {
      return isDisposed;
    },
    get progress() {
      return currentProgress;
    },
    activate(pattern: BossPatternId, opts: BossTelegraphActivateOptions = {}) {
      if (isDisposed) return;
      hideAll();
      currentPattern = pattern;
      lastSyncedAttackIndex = -1;
      lastSyncedPattern = pattern;

      switch (pattern) {
        case 'cleave_sweep':
          configureCleave(opts);
          break;
        case 'halo_charge':
          configureHalo(opts);
          break;
        case 'piercing_lance':
          configureLance(opts);
          break;
        case 'ground_fissure':
          configureFissure(opts);
          break;
      }

      applyProgressToActiveLines(opts.progress ?? 1);
    },
    syncAttack(attack: BossAttackInstance | null, progress = 1) {
      if (isDisposed) return;
      if (!attack) {
        if (currentPattern !== null) hideAll();
        return;
      }

      const sameAttack =
        lastSyncedAttackIndex === attack.attackIndex &&
        lastSyncedPattern === attack.pattern &&
        lastSyncedOriginX === attack.originX &&
        lastSyncedOriginZ === attack.originZ &&
        lastSyncedAngle === attack.angle;

      if (sameAttack) {
        applyProgressToActiveLines(progress);
        return;
      }

      this.activate(attack.pattern, {
        originX: attack.originX,
        originZ: attack.originZ,
        angle: attack.angle,
        rangeMeters: attack.rangeMeters,
        innerRadiusMeters: attack.innerRadiusMeters,
        arcRad: attack.arcRad,
        subCount: attack.subCount,
        seed: attack.attackIndex + 1,
        progress,
        segments: attack.segments,
      });

      lastSyncedAttackIndex = attack.attackIndex;
      lastSyncedPattern = attack.pattern;
      lastSyncedOriginX = attack.originX;
      lastSyncedOriginZ = attack.originZ;
      lastSyncedAngle = attack.angle;
    },
    setProgress(progress: number) {
      if (isDisposed) return;
      applyProgressToActiveLines(progress);
    },
    setPatternVisible(pattern: BossPatternId, visible: boolean) {
      if (isDisposed) return;
      const targetGroup = patternGroups[pattern];
      targetGroup.visible = visible;
      const list = patternLinesMap[pattern];
      if (!visible) {
        for (let i = 0; i < list.length; i++) {
          const ml = list[i];
          if (ml) ml.line.visible = false;
        }
        if (currentPattern === pattern) currentPattern = null;
      } else {
        for (let i = 0; i < list.length; i++) {
          const ml = list[i];
          if (ml) ml.line.visible = true;
        }
      }
    },
    getPatternLines(pattern: BossPatternId) {
      return patternLinesMap[pattern];
    },
    clear() {
      if (isDisposed) return;
      hideAll();
      currentProgress = 0;
    },
    update(time: number) {
      if (isDisposed) return;
      const safeTime = Number.isFinite(time) ? time : 0;

      if (cleaveGroup.visible) {
        for (let i = 0; i < cleaveLines.length; i++) {
          const ml = cleaveLines[i];
          if (!ml?.line.visible) continue;
          ml.update(safeTime);
        }
      }

      if (haloGroup.visible) {
        for (let i = 0; i < haloLines.length; i++) {
          const ml = haloLines[i];
          if (!ml?.line.visible) continue;
          ml.update(safeTime);
          const dir = i % 2 === 0 ? 1 : -1;
          ml.line.rotation.y = safeTime * dir * (0.55 + i * 0.18);
          const pulse = 1 + Math.sin(safeTime * 7.2 + i * 0.9) * 0.045;
          ml.line.scale.set(pulse, 1, pulse);
        }
      }

      if (lanceGroup.visible) {
        for (let i = 0; i < lanceLines.length; i++) {
          const ml = lanceLines[i];
          if (!ml?.line.visible) continue;
          ml.update(safeTime);
        }
      }

      if (fissureGroup.visible) {
        for (let i = 0; i < fissureLines.length; i++) {
          const ml = fissureLines[i];
          if (!ml?.line.visible) continue;
          ml.update(safeTime);
        }
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.resize(width, height);
      }
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      hideAll();
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.dispose();
      }
      cleaveGroup.removeFromParent();
      haloGroup.removeFromParent();
      lanceGroup.removeFromParent();
      fissureGroup.removeFromParent();
      group.removeFromParent();
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Pooled Boss & Enemy Floor Telegraph FX (`POOL_SIZE = 16`)                 */
/* -------------------------------------------------------------------------- */

export const POOL_SIZE = 16;
export const FLOOR_TELEGRAPH_SEGMENTS = 48;
export const FLOOR_TELEGRAPH_MIN_WINDUP_STEPS = 30;

export const FLOOR_TELEGRAPH_PALETTE = {
  crimson: PAL.crimson,
  crimsonBright: 0xff2442,
  amber: PAL.amber,
  moltenCore: 0xff6a1f,
  moltenRim: 0xff2a1a,
} as const;

export type FloorTelegraphKind = 'slam' | 'cone' | 'hazard';

/**
 * Read-only floor telegraph descriptor compatible with `Sector1BossTelegraph`
 * and general enemy telegraph snapshots.
 */
export interface FloorTelegraphInput {
  readonly shape?: 'circle' | 'slam' | 'cone' | 'sweep' | 'hazard' | string;
  readonly kind?: FloorTelegraphKind | string;
  readonly pattern?: Sector1BossPatternId | BossPatternId | string;
  readonly isHeavySlam?: boolean;
  readonly active?: boolean;
  readonly x?: number;
  readonly z?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly angle?: number;
  readonly radiusMeters?: number;
  readonly rangeMeters?: number;
  readonly radius?: number;
  readonly range?: number;
  readonly arcRad?: number;
  readonly arc?: number;
  readonly windupSteps?: number;
  readonly steps?: number;
  readonly elapsedSteps?: number;
  readonly statusStep?: number;
  readonly step?: number;
  readonly remainingSteps?: number;
  readonly progress?: number;
}

/** Read-only molten floor hazard descriptor compatible with `Sector1HazardZone`. */
export interface FloorHazardInput {
  readonly kind?: string;
  readonly x: number;
  readonly z: number;
  readonly radiusMeters?: number;
  readonly radius?: number;
  readonly remainingSteps?: number;
  readonly maxSteps?: number;
  readonly active?: boolean;
}

export interface BossTelegraphPool {
  readonly group: THREE.Group;
  readonly capacity: number;
  readonly disposed: boolean;
  sync(
    activeTelegraphs:
      | FloorTelegraphInput
      | Sector1BossTelegraph
      | readonly (FloorTelegraphInput | Sector1BossTelegraph)[]
      | null
      | undefined,
    hazards?: readonly (FloorHazardInput | Sector1HazardZone)[] | null,
  ): void;
  activeCount(): number;
  dispose(): void;
}

interface FloorTelegraphSlot {
  readonly root: THREE.Group;
  readonly slamGroup: THREE.Group;
  readonly slamOuterMesh: THREE.Mesh;
  readonly slamFillMesh: THREE.Mesh;
  readonly coneGroup: THREE.Group;
  readonly coneArcMesh: THREE.Mesh;
  readonly coneFillMesh: THREE.Mesh;
  readonly coneLeftEdgeMesh: THREE.Mesh;
  readonly coneRightEdgeMesh: THREE.Mesh;
  readonly coneArcPosAttr: THREE.BufferAttribute;
  readonly coneFillPosAttr: THREE.BufferAttribute;
  readonly hazardGroup: THREE.Group;
  readonly hazardOuterMesh: THREE.Mesh;
  readonly hazardInnerMesh: THREE.Mesh;
  lastConeArcRad: number;
  activeKind: FloorTelegraphKind | null;
}

const MIN_CONE_ARC_RAD = 0.05;
const MIN_FILL_SCALE = 0.001;

function writeConeFillPositions(positions: Float32Array, segments: number, arcRad: number): void {
  positions[0] = 0;
  positions[1] = 0;
  positions[2] = 0;
  const half = arcRad * 0.5;
  for (let i = 0; i <= segments; i++) {
    const theta = -half + (arcRad * i) / segments;
    const base = (i + 1) * 3;
    positions[base] = Math.sin(theta);
    positions[base + 1] = 0;
    positions[base + 2] = Math.cos(theta);
  }
}

function buildUnitConeFillGeometry(segments: number): {
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
} {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 2) * 3);
  const indices = new Uint16Array(segments * 3);
  for (let i = 0; i < segments; i++) {
    const base = i * 3;
    indices[base] = 0;
    indices[base + 1] = i + 1;
    indices[base + 2] = i + 2;
  }
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  writeConeFillPositions(positions, segments, Math.PI * 0.5);
  geometry.computeVertexNormals();
  return { geometry, posAttr };
}

function writeConeArcPositions(
  positions: Float32Array,
  segments: number,
  arcRad: number,
  innerRadius: number,
  outerRadius: number,
): void {
  const half = arcRad * 0.5;
  for (let i = 0; i <= segments; i++) {
    const theta = -half + (arcRad * i) / segments;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const base = i * 6;
    positions[base] = sin * innerRadius;
    positions[base + 1] = 0;
    positions[base + 2] = cos * innerRadius;
    positions[base + 3] = sin * outerRadius;
    positions[base + 4] = 0;
    positions[base + 5] = cos * outerRadius;
  }
}

function buildUnitConeArcGeometry(segments: number): {
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
} {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = new Uint16Array(segments * 6);
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const base = i * 6;
    indices[base] = a;
    indices[base + 1] = b;
    indices[base + 2] = c;
    indices[base + 3] = b;
    indices[base + 4] = d;
    indices[base + 5] = c;
  }
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  writeConeArcPositions(positions, segments, Math.PI * 0.5, 0.88, 1.0);
  geometry.computeVertexNormals();
  return { geometry, posAttr };
}

function resolveTelegraphKind(t: FloorTelegraphInput, arcRad: number): FloorTelegraphKind {
  if (t.shape === 'hazard' || t.kind === 'hazard' || t.kind === 'molten_floor') {
    return 'hazard';
  }
  if (t.shape === 'cone' || t.shape === 'sweep' || t.kind === 'cone') {
    return 'cone';
  }
  if (
    t.shape === 'circle' ||
    t.shape === 'slam' ||
    t.shape === 'phase_shift_ring' ||
    t.kind === 'slam' ||
    t.kind === 'phase_shift_ring' ||
    t.isHeavySlam === true
  ) {
    return 'slam';
  }
  return arcRad < TAU - 0.01 ? 'cone' : 'slam';
}

function resolveTelegraphProgress(t: FloorTelegraphInput): number {
  if (typeof t.progress === 'number' && Number.isFinite(t.progress)) {
    return clamp01(t.progress);
  }
  const totalSteps = Math.max(1, finiteOr(t.windupSteps ?? t.steps, FLOOR_TELEGRAPH_MIN_WINDUP_STEPS));
  const elapsed = t.elapsedSteps ?? t.statusStep ?? t.step;
  if (typeof elapsed === 'number' && Number.isFinite(elapsed)) {
    return clamp01(elapsed / totalSteps);
  }
  if (typeof t.remainingSteps === 'number' && Number.isFinite(t.remainingSteps)) {
    return clamp01(1 - t.remainingSteps / totalSteps);
  }
  return 1;
}

function hideFloorSlot(slot: FloorTelegraphSlot): void {
  slot.root.visible = false;
  slot.slamGroup.visible = false;
  slot.coneGroup.visible = false;
  slot.hazardGroup.visible = false;
  slot.activeKind = null;
}

/**
 * Pre-allocates a fixed pool (`POOL_SIZE = 16`) of reusable WebGPU-native floor telegraphs
 * for circular slams, sweeping cones, and molten hazard zones with zero per-frame allocations.
 */
export function createBossTelegraphPool(parent?: THREE.Object3D): BossTelegraphPool {
  const group = new THREE.Group();
  group.name = 'boss-floor-telegraph-pool';
  if (parent) {
    parent.add(group);
  }

  const floorY = TELEGRAPH.lift;

  // Shared geometries (`>= 30` segments) created once for the entire pool.
  const slamOuterGeo = new THREE.RingGeometry(0.88, 1.0, FLOOR_TELEGRAPH_SEGMENTS);
  slamOuterGeo.rotateX(-Math.PI / 2);

  const slamFillGeo = new THREE.CircleGeometry(1.0, FLOOR_TELEGRAPH_SEGMENTS);
  slamFillGeo.rotateX(-Math.PI / 2);

  const coneEdgeGeo = new THREE.PlaneGeometry(0.08, 1.0);
  coneEdgeGeo.rotateX(-Math.PI / 2);
  coneEdgeGeo.translate(0, 0, 0.5);

  const hazardOuterGeo = new THREE.RingGeometry(0.84, 1.0, FLOOR_TELEGRAPH_SEGMENTS);
  hazardOuterGeo.rotateX(-Math.PI / 2);

  const hazardInnerGeo = new THREE.CircleGeometry(0.92, FLOOR_TELEGRAPH_SEGMENTS);
  hazardInnerGeo.rotateX(-Math.PI / 2);

  // Shared WebGPU/WebGL2-safe NodeMaterials (zero GLSL).
  const slamOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const slamFillMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.amber,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coneOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.crimson,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coneFillMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.amber,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hazardOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.moltenRim,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hazardInnerMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.moltenCore,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geometries: THREE.BufferGeometry[] = [
    slamOuterGeo,
    slamFillGeo,
    coneEdgeGeo,
    hazardOuterGeo,
    hazardInnerGeo,
  ];

  const materials: THREE.Material[] = [
    slamOuterMat,
    slamFillMat,
    coneOuterMat,
    coneFillMat,
    hazardOuterMat,
    hazardInnerMat,
  ];

  const slots: FloorTelegraphSlot[] = [];

  for (let i = 0; i < POOL_SIZE; i++) {
    const root = new THREE.Group();
    root.name = `boss-floor-telegraph-slot-${i}`;
    root.visible = false;

    const slamGroup = new THREE.Group();
    slamGroup.name = 'telegraph-slam';
    slamGroup.visible = false;

    const slamOuterMesh = new THREE.Mesh(slamOuterGeo, slamOuterMat);
    slamOuterMesh.name = 'slam-outer-ring';
    slamOuterMesh.position.y = floorY;
    slamOuterMesh.frustumCulled = false;

    const slamFillMesh = new THREE.Mesh(slamFillGeo, slamFillMat);
    slamFillMesh.name = 'slam-windup-fill';
    slamFillMesh.position.y = floorY + 0.004;
    slamFillMesh.frustumCulled = false;

    slamGroup.add(slamOuterMesh, slamFillMesh);

    const coneGroup = new THREE.Group();
    coneGroup.name = 'telegraph-cone';
    coneGroup.visible = false;

    const coneArcBuilt = buildUnitConeArcGeometry(FLOOR_TELEGRAPH_SEGMENTS);
    const coneFillBuilt = buildUnitConeFillGeometry(FLOOR_TELEGRAPH_SEGMENTS);
    geometries.push(coneArcBuilt.geometry, coneFillBuilt.geometry);

    const coneArcMesh = new THREE.Mesh(coneArcBuilt.geometry, coneOuterMat);
    coneArcMesh.name = 'cone-outer-arc';
    coneArcMesh.position.y = floorY;
    coneArcMesh.frustumCulled = false;

    const coneFillMesh = new THREE.Mesh(coneFillBuilt.geometry, coneFillMat);
    coneFillMesh.name = 'cone-windup-fill';
    coneFillMesh.position.y = floorY + 0.004;
    coneFillMesh.frustumCulled = false;

    const coneLeftEdgeMesh = new THREE.Mesh(coneEdgeGeo, coneOuterMat);
    coneLeftEdgeMesh.name = 'cone-edge-left';
    coneLeftEdgeMesh.position.y = floorY + 0.002;
    coneLeftEdgeMesh.frustumCulled = false;

    const coneRightEdgeMesh = new THREE.Mesh(coneEdgeGeo, coneOuterMat);
    coneRightEdgeMesh.name = 'cone-edge-right';
    coneRightEdgeMesh.position.y = floorY + 0.002;
    coneRightEdgeMesh.frustumCulled = false;

    coneGroup.add(coneArcMesh, coneFillMesh, coneLeftEdgeMesh, coneRightEdgeMesh);

    const hazardGroup = new THREE.Group();
    hazardGroup.name = 'telegraph-hazard';
    hazardGroup.visible = false;

    const hazardOuterMesh = new THREE.Mesh(hazardOuterGeo, hazardOuterMat);
    hazardOuterMesh.name = 'hazard-outer-ring';
    hazardOuterMesh.position.y = floorY - 0.004;
    hazardOuterMesh.frustumCulled = false;

    const hazardInnerMesh = new THREE.Mesh(hazardInnerGeo, hazardInnerMat);
    hazardInnerMesh.name = 'hazard-molten-core';
    hazardInnerMesh.position.y = floorY - 0.001;
    hazardInnerMesh.frustumCulled = false;

    hazardGroup.add(hazardOuterMesh, hazardInnerMesh);

    root.add(slamGroup, coneGroup, hazardGroup);
    group.add(root);

    slots.push({
      root,
      slamGroup,
      slamOuterMesh,
      slamFillMesh,
      coneGroup,
      coneArcMesh,
      coneFillMesh,
      coneLeftEdgeMesh,
      coneRightEdgeMesh,
      coneArcPosAttr: coneArcBuilt.posAttr,
      coneFillPosAttr: coneFillBuilt.posAttr,
      hazardGroup,
      hazardOuterMesh,
      hazardInnerMesh,
      lastConeArcRad: Math.PI * 0.5,
      activeKind: null,
    });
  }

  let activeSlots = 0;
  let isDisposed = false;

  function assignTelegraph(slot: FloorTelegraphSlot, entry: FloorTelegraphInput): void {
    const x = finiteOr(entry.x ?? entry.originX, 0);
    const z = finiteOr(entry.z ?? entry.originZ, 0);
    const radius = Math.max(
      0.25,
      finiteOr(entry.radiusMeters ?? entry.rangeMeters ?? entry.radius ?? entry.range, 1),
    );
    const angle = finiteOr(entry.angle, 0);
    const rawArc = finiteOr(entry.arcRad ?? entry.arc, TAU);
    const arcRad = Math.max(MIN_CONE_ARC_RAD, Math.min(TAU, rawArc));
    const kind = resolveTelegraphKind(entry, arcRad);
    const progress = resolveTelegraphProgress(entry);
    const fillScale = Math.max(MIN_FILL_SCALE, progress) * radius;

    slot.root.position.set(x, 0, z);
    slot.root.rotation.set(0, kind === 'cone' ? angle : 0, 0);
    slot.root.visible = true;
    slot.activeKind = kind;

    if (kind === 'slam') {
      slot.slamGroup.visible = true;
      slot.coneGroup.visible = false;
      slot.hazardGroup.visible = false;
      slot.slamOuterMesh.scale.set(radius, 1, radius);
      slot.slamFillMesh.scale.set(fillScale, 1, fillScale);
    } else if (kind === 'cone') {
      slot.slamGroup.visible = false;
      slot.coneGroup.visible = true;
      slot.hazardGroup.visible = false;

      if (Math.abs(arcRad - slot.lastConeArcRad) > 1e-4) {
        writeConeArcPositions(
          slot.coneArcPosAttr.array as Float32Array,
          FLOOR_TELEGRAPH_SEGMENTS,
          arcRad,
          0.88,
          1.0,
        );
        slot.coneArcPosAttr.needsUpdate = true;

        writeConeFillPositions(slot.coneFillPosAttr.array as Float32Array, FLOOR_TELEGRAPH_SEGMENTS, arcRad);
        slot.coneFillPosAttr.needsUpdate = true;
        slot.lastConeArcRad = arcRad;
      }

      const halfArc = arcRad * 0.5;
      slot.coneArcMesh.scale.set(radius, 1, radius);
      slot.coneFillMesh.scale.set(fillScale, 1, fillScale);
      slot.coneLeftEdgeMesh.rotation.y = -halfArc;
      slot.coneLeftEdgeMesh.scale.set(1, 1, radius);
      slot.coneRightEdgeMesh.rotation.y = halfArc;
      slot.coneRightEdgeMesh.scale.set(1, 1, radius);
    } else {
      slot.slamGroup.visible = false;
      slot.coneGroup.visible = false;
      slot.hazardGroup.visible = true;
      slot.hazardOuterMesh.scale.set(radius, 1, radius);
      slot.hazardInnerMesh.scale.set(fillScale, 1, fillScale);
    }
  }

  function assignHazard(slot: FloorTelegraphSlot, hazard: FloorHazardInput): void {
    const x = finiteOr(hazard.x, 0);
    const z = finiteOr(hazard.z, 0);
    const radius = Math.max(0.25, finiteOr(hazard.radiusMeters ?? hazard.radius, 1));
    const maxSteps = Math.max(1, finiteOr(hazard.maxSteps, 240));
    const lifeRatio =
      typeof hazard.remainingSteps === 'number' && Number.isFinite(hazard.remainingSteps)
        ? clamp01(hazard.remainingSteps / maxSteps)
        : 1;
    const innerScale = radius * (0.78 + 0.18 * lifeRatio);

    slot.root.position.set(x, 0, z);
    slot.root.rotation.set(0, 0, 0);
    slot.root.visible = true;
    slot.activeKind = 'hazard';

    slot.slamGroup.visible = false;
    slot.coneGroup.visible = false;
    slot.hazardGroup.visible = true;
    slot.hazardOuterMesh.scale.set(radius, 1, radius);
    slot.hazardInnerMesh.scale.set(innerScale, 1, innerScale);
  }

  return {
    group,
    capacity: POOL_SIZE,
    get disposed() {
      return isDisposed;
    },
    sync(activeTelegraphs, hazards) {
      if (isDisposed) return;

      let nextSlot = 0;

      if (activeTelegraphs) {
        if (Array.isArray(activeTelegraphs)) {
          for (let i = 0; i < activeTelegraphs.length && nextSlot < POOL_SIZE; i++) {
            const entry = activeTelegraphs[i];
            if (!entry || entry.active === false) continue;
            const slot = slots[nextSlot];
            if (!slot) break;
            assignTelegraph(slot, entry);
            nextSlot++;
          }
        } else {
          const single = activeTelegraphs as FloorTelegraphInput;
          if (single.active !== false && nextSlot < POOL_SIZE) {
            const slot = slots[nextSlot];
            if (slot) {
              assignTelegraph(slot, single);
              nextSlot++;
            }
          }
        }
      }

      if (hazards) {
        for (let i = 0; i < hazards.length && nextSlot < POOL_SIZE; i++) {
          const hazard = hazards[i];
          if (!hazard || hazard.active === false) continue;
          if (typeof hazard.remainingSteps === 'number' && hazard.remainingSteps <= 0) continue;
          const slot = slots[nextSlot];
          if (!slot) break;
          assignHazard(slot, hazard);
          nextSlot++;
        }
      }

      for (let i = nextSlot; i < POOL_SIZE; i++) {
        const slot = slots[i];
        if (slot) hideFloorSlot(slot);
      }

      activeSlots = nextSlot;
    },
    activeCount() {
      return activeSlots;
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      activeSlots = 0;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot) hideFloorSlot(slot);
      }
      for (let i = 0; i < geometries.length; i++) {
        geometries[i]?.dispose();
      }
      for (let i = 0; i < materials.length; i++) {
        materials[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Sector 1 Zone Boss Phase-Shift Shockwave Ring Telegraphs (`0.8 s` / 48t)   */
/* -------------------------------------------------------------------------- */

export const PHASE_SHIFT_RING_POOL_SIZE = 4;
export const PHASE_SHIFT_RING_SEGMENTS = 64;
export const PHASE_SHIFT_DEFAULT_TICKS = 48;

export interface Sector1PhaseShiftRingStyle {
  readonly zoneId: Sector1ZoneBossId;
  readonly outerColor: number;
  readonly pulseColor: number;
  readonly fillColor: number;
  readonly defaultRadiusMeters: number;
  readonly dashSpeed: number;
  readonly pulseSpeed: number;
}

export const SECTOR1_PHASE_SHIFT_RING_STYLES: Readonly<
  Record<Sector1ZoneBossId, Sector1PhaseShiftRingStyle>
> = {
  corroded_noir: {
    zoneId: 'corroded_noir',
    outerColor: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    pulseColor: PAL.white,
    fillColor: FLOOR_TELEGRAPH_PALETTE.crimson,
    defaultRadiusMeters: 6.5,
    dashSpeed: 3.2,
    pulseSpeed: 8.5,
  },
  subdeck_media: {
    zoneId: 'subdeck_media',
    outerColor: FLOOR_TELEGRAPH_PALETTE.amber,
    pulseColor: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    fillColor: FLOOR_TELEGRAPH_PALETTE.moltenCore,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.6,
    pulseSpeed: 9.2,
  },
  cyanotype_vault: {
    zoneId: 'cyanotype_vault',
    outerColor: PAL.cyan,
    pulseColor: PAL.blue,
    fillColor: PAL.cyan,
    defaultRadiusMeters: 7.2,
    dashSpeed: 4.0,
    pulseSpeed: 10.0,
  },
};

export interface PhaseShiftRingInput {
  readonly zoneId?: Sector1ZoneBossId | string;
  readonly sector2ZoneId?: string;
  readonly bossArchetype?: string;
  readonly ringAccentHex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly x?: number;
  readonly z?: number;
  readonly radiusMeters?: number;
  readonly remainingTicks?: number;
  readonly totalTicks?: number;
  readonly progress?: number;
  readonly active?: boolean;
}

export const SECTOR2_PHASE_SHIFT_RING_STYLES: Readonly<Record<string, Sector1PhaseShiftRingStyle>> = {
  sodium_lightbox: {
    zoneId: 'corroded_noir',
    outerColor: 0xffb347,
    pulseColor: PAL.white,
    fillColor: 0xe67a1e,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.4,
    pulseSpeed: 8.8,
  },
  monolith_arbiter: {
    zoneId: 'corroded_noir',
    outerColor: 0xffb347,
    pulseColor: PAL.white,
    fillColor: 0xe67a1e,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.4,
    pulseSpeed: 8.8,
  },
  ferrofluid_forge: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  copper_oxide_king: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  copper_oxide_prime: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  amber_dew: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  amber_hydra: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  amber_manifold: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  cobalt_leviathan: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: 0xffb347,
    fillColor: 0x0e6e7a,
    defaultRadiusMeters: 8.0,
    dashSpeed: 4.0,
    pulseSpeed: 10.0,
  },
};

export interface PhaseShiftShockwaveRendererOptions {
  readonly parent?: THREE.Object3D;
  readonly resolution?: readonly [number, number];
  readonly groundY?: number;
}

export interface PhaseShiftShockwaveRenderer {
  readonly group: THREE.Group;
  readonly capacity: number;
  readonly disposed: boolean;
  sync(
    rings:
      | PhaseShiftRingInput
      | PhaseShiftRingTelegraph
      | readonly (PhaseShiftRingInput | PhaseShiftRingTelegraph)[]
      | null
      | undefined,
  ): void;
  update(time: number): void;
  resize(width: number, height: number): void;
  activeCount(): number;
  dispose(): void;
}

interface PhaseShiftSlot {
  readonly root: THREE.Group;
  readonly boundaryLine: AnimatedMeshLine;
  readonly shockwaveLine: AnimatedMeshLine;
  readonly rimMesh: THREE.Mesh;
  readonly fillMesh: THREE.Mesh;
  readonly rimMat: THREE.MeshBasicNodeMaterial;
  readonly fillMat: THREE.MeshBasicNodeMaterial;
  lastZoneId: string | null;
  lastAccentHex: number;
}

function resolvePhaseShiftStyle(entry: PhaseShiftRingInput): {
  key: string;
  style: Sector1PhaseShiftRingStyle;
  outerColor: number;
} {
  const s2Key =
    entry.sector2ZoneId ??
    entry.bossArchetype ??
    (typeof entry.zoneId === 'string' ? entry.zoneId : undefined);
  const s2Style = s2Key ? SECTOR2_PHASE_SHIFT_RING_STYLES[s2Key] : undefined;
  if (s2Key && s2Style) {
    const outerColor =
      typeof entry.ringAccentHex === 'number' && Number.isFinite(entry.ringAccentHex)
        ? entry.ringAccentHex
        : s2Style.outerColor;
    return { key: s2Key, style: s2Style, outerColor };
  }
  const zoneId: Sector1ZoneBossId =
    entry.zoneId === 'subdeck_media' || entry.zoneId === 'cyanotype_vault' ? entry.zoneId : 'corroded_noir';
  const s1Style = SECTOR1_PHASE_SHIFT_RING_STYLES[zoneId];
  const outerColor =
    typeof entry.ringAccentHex === 'number' && Number.isFinite(entry.ringAccentHex)
      ? entry.ringAccentHex
      : s1Style.outerColor;
  return { key: zoneId, style: s1Style, outerColor };
}

function resolvePhaseShiftProgress(entry: PhaseShiftRingInput): number {
  if (typeof entry.progress === 'number' && Number.isFinite(entry.progress)) {
    return clamp01(entry.progress);
  }
  const total = Math.max(1, finiteOr(entry.totalTicks, PHASE_SHIFT_DEFAULT_TICKS));
  if (typeof entry.remainingTicks === 'number' && Number.isFinite(entry.remainingTicks)) {
    return clamp01(1 - entry.remainingTicks / total);
  }
  return 0;
}

/**
 * Creates a pooled WebGPU-native floor shockwave ring renderer for all 3 Sector 1 Zone Bosses
 * (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) during their `48`-tick (`0.8 s`)
 * invulnerable phase-shift pulse. Zero GLSL, zero per-frame allocations.
 */
export function createPhaseShiftShockwaveRenderer(
  options: PhaseShiftShockwaveRendererOptions = {},
): PhaseShiftShockwaveRenderer {
  const groundY = finiteOr(options.groundY, TELEGRAPH.lift + 0.006);
  const group = new THREE.Group();
  group.name = 'boss-phase-shift-shockwave-rings';
  if (options.parent) {
    options.parent.add(group);
  }

  const unitRingBuf = new Float32Array((PHASE_SHIFT_RING_SEGMENTS + 1) * 3);
  writeRingPositions(unitRingBuf, PHASE_SHIFT_RING_SEGMENTS, 1.0, groundY);

  const rimGeo = new THREE.RingGeometry(0.9, 1.0, PHASE_SHIFT_RING_SEGMENTS);
  rimGeo.rotateX(-Math.PI / 2);

  const fillGeo = new THREE.CircleGeometry(1.0, PHASE_SHIFT_RING_SEGMENTS);
  fillGeo.rotateX(-Math.PI / 2);

  const slots: PhaseShiftSlot[] = [];
  const allLines: AnimatedMeshLine[] = [];
  const slotMaterials: THREE.Material[] = [];

  for (let i = 0; i < PHASE_SHIFT_RING_POOL_SIZE; i++) {
    const root = new THREE.Group();
    root.name = `phase-shift-ring-slot-${i}`;
    root.visible = false;

    const defaultStyle = SECTOR1_PHASE_SHIFT_RING_STYLES.corroded_noir;

    const boundaryLine = createAnimatedMeshLine(unitRingBuf, {
      name: `phase-shift-boundary-${i}`,
      color: defaultStyle.outerColor,
      linewidth: 0.22,
      worldUnits: true,
      dashed: true,
      dashSize: 0.45,
      gapSize: 0.16,
      dashSpeed: defaultStyle.dashSpeed,
      pulseAmplitude: 0.28,
      pulseSpeed: defaultStyle.pulseSpeed,
      opacity: 0.94,
      transparent: true,
      depthWrite: false,
      resolution: options.resolution,
    });
    boundaryLine.line.frustumCulled = false;

    const shockwaveLine = createAnimatedMeshLine(unitRingBuf, {
      name: `phase-shift-shockwave-${i}`,
      color: defaultStyle.pulseColor,
      linewidth: 0.3,
      worldUnits: true,
      dashed: false,
      dashSpeed: 0,
      pulseAmplitude: 0.36,
      pulseSpeed: defaultStyle.pulseSpeed * 1.2,
      opacity: 0.96,
      transparent: true,
      depthWrite: false,
      resolution: options.resolution,
    });
    shockwaveLine.line.frustumCulled = false;

    const rimMat = new THREE.MeshBasicNodeMaterial({
      color: defaultStyle.outerColor,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const fillMat = new THREE.MeshBasicNodeMaterial({
      color: defaultStyle.fillColor,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.name = 'phase-shift-rim-mesh';
    rimMesh.position.y = groundY;
    rimMesh.frustumCulled = false;

    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.name = 'phase-shift-fill-mesh';
    fillMesh.position.y = groundY - 0.002;
    fillMesh.frustumCulled = false;

    root.add(fillMesh, rimMesh, boundaryLine.line, shockwaveLine.line);
    group.add(root);

    allLines.push(boundaryLine, shockwaveLine);
    slotMaterials.push(rimMat, fillMat);
    slots.push({
      root,
      boundaryLine,
      shockwaveLine,
      rimMesh,
      fillMesh,
      rimMat,
      fillMat,
      lastZoneId: null,
      lastAccentHex: -1,
    });
  }

  let activeSlots = 0;
  let isDisposed = false;

  function assignSlot(slot: PhaseShiftSlot, entry: PhaseShiftRingInput): void {
    const { key, style, outerColor } = resolvePhaseShiftStyle(entry);
    const x = finiteOr(entry.originX ?? entry.x, 0);
    const z = finiteOr(entry.originZ ?? entry.z, 0);
    const radius = Math.max(0.5, finiteOr(entry.radiusMeters, style.defaultRadiusMeters));
    const progress = resolvePhaseShiftProgress(entry);
    const pulseScale = Math.max(0.15, 0.22 + progress * 0.78) * radius;
    const fillScale = Math.max(MIN_FILL_SCALE, progress) * radius;

    if (slot.lastZoneId !== key || slot.lastAccentHex !== outerColor) {
      slot.boundaryLine.setColor(outerColor);
      slot.shockwaveLine.setColor(style.pulseColor);
      slot.rimMat.color.setHex(outerColor);
      slot.fillMat.color.setHex(style.fillColor);
      slot.lastZoneId = key;
      slot.lastAccentHex = outerColor;
    }

    slot.root.position.set(x, 0, z);
    slot.root.visible = true;

    slot.boundaryLine.line.scale.set(radius, 1, radius);
    slot.boundaryLine.setProgress(1);

    slot.shockwaveLine.line.scale.set(pulseScale, 1, pulseScale);
    slot.shockwaveLine.setProgress(1);

    slot.rimMesh.scale.set(radius, 1, radius);
    slot.fillMesh.scale.set(fillScale, 1, fillScale);
    slot.fillMat.opacity = 0.28 * (1 - progress * 0.45);
  }

  return {
    group,
    capacity: PHASE_SHIFT_RING_POOL_SIZE,
    get disposed() {
      return isDisposed;
    },
    sync(rings) {
      if (isDisposed) return;

      let nextSlot = 0;
      if (rings) {
        if (Array.isArray(rings)) {
          for (let i = 0; i < rings.length && nextSlot < PHASE_SHIFT_RING_POOL_SIZE; i++) {
            const entry = rings[i];
            if (!entry || entry.active === false) continue;
            const slot = slots[nextSlot];
            if (!slot) break;
            assignSlot(slot, entry);
            nextSlot++;
          }
        } else {
          const single = rings as PhaseShiftRingInput;
          if (single.active !== false) {
            const slot = slots[0];
            if (slot) {
              assignSlot(slot, single);
              nextSlot = 1;
            }
          }
        }
      }

      for (let i = nextSlot; i < PHASE_SHIFT_RING_POOL_SIZE; i++) {
        const slot = slots[i];
        if (slot) slot.root.visible = false;
      }
      activeSlots = nextSlot;
    },
    update(time: number) {
      if (isDisposed) return;
      const safeTime = Number.isFinite(time) ? time : 0;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot?.root.visible) continue;
        slot.boundaryLine.update(safeTime);
        slot.shockwaveLine.update(safeTime);
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.resize(width, height);
      }
    },
    activeCount() {
      return activeSlots;
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      activeSlots = 0;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot) slot.root.visible = false;
      }
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.dispose();
      }
      rimGeo.dispose();
      fillGeo.dispose();
      for (let i = 0; i < slotMaterials.length; i++) {
        slotMaterials[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Sector 2 Boss & Cobalt Leviathan Capstone Telegraphs (`Line2NodeMaterial`) */
/* -------------------------------------------------------------------------- */

export const SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS = [
  'cobalt_arc_sweep',
  'ferrofluid_eruption',
  'sodium_crucible_beam',
  'magnetic_vortex',
  'slag_fissure',
  'rail_barrage',
] as const;

export type Sector2CapstoneTelegraphPatternId = (typeof SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS)[number];

const ACT2_PATTERN_TO_CAPSTONE_TELEGRAPH: Readonly<Record<string, Sector2CapstoneTelegraphPatternId>> = {
  cobalt_arc_sweep: 'cobalt_arc_sweep',
  slag_cleave: 'cobalt_arc_sweep',
  ferrofluid_eruption: 'ferrofluid_eruption',
  ferrofluid_spike_ring: 'ferrofluid_eruption',
  sodium_crucible_beam: 'sodium_crucible_beam',
  sodium_beam_sweep: 'sodium_crucible_beam',
  magnetic_vortex: 'magnetic_vortex',
  magnetic_vortex_pull: 'magnetic_vortex',
  slag_fissure: 'slag_fissure',
  crucible_eruption: 'slag_fissure',
  rail_barrage: 'rail_barrage',
  cobalt_orbital_barrage: 'rail_barrage',
};

export function resolveSector2CapstonePattern(
  patternHint: string | undefined,
  fallbackBossPattern?: BossPatternId,
): Sector2CapstoneTelegraphPatternId {
  const mapped = patternHint ? ACT2_PATTERN_TO_CAPSTONE_TELEGRAPH[patternHint] : undefined;
  if (mapped) return mapped;
  switch (fallbackBossPattern) {
    case 'cleave_sweep':
      return 'cobalt_arc_sweep';
    case 'halo_charge':
      return 'ferrofluid_eruption';
    case 'piercing_lance':
      return 'sodium_crucible_beam';
    case 'ground_fissure':
      return 'slag_fissure';
    default:
      return 'cobalt_arc_sweep';
  }
}

export interface Sector2CapstoneTelegraphActivateOptions {
  readonly x?: number;
  readonly z?: number;
  readonly angle?: number;
  readonly range?: number;
  readonly arcRad?: number;
  readonly progress?: number;
}

export interface Sector2BossTelegraphRendererOptions {
  readonly parent?: THREE.Object3D;
  readonly resolution?: readonly [number, number];
  readonly groundY?: number;
}

export interface Sector2BossTelegraphRenderer {
  readonly group: THREE.Group;
  readonly patternGroups: Readonly<Record<Sector2CapstoneTelegraphPatternId, THREE.Group>>;
  readonly lines: readonly AnimatedMeshLine[];
  readonly disposed: boolean;
  activate(pattern: Sector2CapstoneTelegraphPatternId, opts?: Sector2CapstoneTelegraphActivateOptions): void;
  syncLiveTelegraph(telegraph: LiveBossAttackTelegraph | null): void;
  syncAttack(
    attack: BossAttackInstance | null,
    patternHint?: Sector2CapstonePatternId | string,
    progress?: number,
  ): void;
  activePattern(): Sector2CapstoneTelegraphPatternId | null;
  clear(): void;
  update(time: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

const S2_COBALT_CYAN = 0x18e0d0;
const S2_COBALT_BRIGHT = 0x8ef9f3;
const S2_SODIUM_AMBER = 0xffb347;
const S2_SLAG_ORANGE = 0xff5a1f;
const S2_FERRO_VIOLET = 0x52c8ff;

function buildSectorArcRingPositions(
  radius: number,
  y: number,
  startAngle: number,
  endAngle: number,
  segments: number,
): Float32Array {
  const pts = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = startAngle + (endAngle - startAngle) * t;
    pts[i * 3] = Math.sin(theta) * radius;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = Math.cos(theta) * radius;
  }
  return pts;
}

export function createSector2BossTelegraphRenderer(
  options: Sector2BossTelegraphRendererOptions = {},
): Sector2BossTelegraphRenderer {
  const group = new THREE.Group();
  group.name = 'sector2-boss-telegraphs';
  if (options.parent) options.parent.add(group);

  const groundY = options.groundY ?? TELEGRAPH.lift;
  const resolution = options.resolution;
  const lines: AnimatedMeshLine[] = [];

  const arcSweepGroup = new THREE.Group();
  arcSweepGroup.name = 'sector2-telegraph-cobalt_arc_sweep';
  arcSweepGroup.visible = false;

  const ferroEruptionGroup = new THREE.Group();
  ferroEruptionGroup.name = 'sector2-telegraph-ferrofluid_eruption';
  ferroEruptionGroup.visible = false;

  const sodiumBeamGroup = new THREE.Group();
  sodiumBeamGroup.name = 'sector2-telegraph-sodium_crucible_beam';
  sodiumBeamGroup.visible = false;

  const vortexGroup = new THREE.Group();
  vortexGroup.name = 'sector2-telegraph-magnetic_vortex';
  vortexGroup.visible = false;

  const slagFissureGroup = new THREE.Group();
  slagFissureGroup.name = 'sector2-telegraph-slag_fissure';
  slagFissureGroup.visible = false;

  const railBarrageGroup = new THREE.Group();
  railBarrageGroup.name = 'sector2-telegraph-rail_barrage';
  railBarrageGroup.visible = false;

  group.add(
    arcSweepGroup,
    ferroEruptionGroup,
    sodiumBeamGroup,
    vortexGroup,
    slagFissureGroup,
    railBarrageGroup,
  );

  // 1. cobalt_arc_sweep (wide multi-ribbon crescent sweep + radial edges)
  const arcLines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.52 + i * 0.16;
    const pts = buildSectorArcRingPositions(r, groundY + i * 0.008, -Math.PI * 0.45, Math.PI * 0.45, 32);
    const line = createAnimatedMeshLine(pts, {
      color: i % 2 === 0 ? S2_COBALT_CYAN : S2_SODIUM_AMBER,
      linewidth: i === 3 ? 0.16 : 0.11,
      worldUnits: true,
      dashed: true,
      dashSize: 0.42,
      gapSize: 0.18,
      dashSpeed: 2.8 + i * 0.35,
      opacity: 0.92,
      resolution,
      name: `s2-arc-sweep-${i}`,
    });
    arcSweepGroup.add(line.line);
    arcLines.push(line);
    lines.push(line);
  }
  const arcEdges = createAnimatedMeshLine(
    new Float32Array([
      Math.sin(-Math.PI * 0.45) * 1.0,
      groundY + 0.01,
      Math.cos(-Math.PI * 0.45) * 1.0,
      0,
      groundY + 0.01,
      0,
      Math.sin(Math.PI * 0.45) * 1.0,
      groundY + 0.01,
      Math.cos(Math.PI * 0.45) * 1.0,
    ]),
    {
      color: S2_COBALT_BRIGHT,
      linewidth: 0.1,
      worldUnits: true,
      dashed: false,
      opacity: 0.88,
      resolution,
      name: 's2-arc-sweep-edges',
    },
  );
  arcSweepGroup.add(arcEdges.line);
  arcLines.push(arcEdges);
  lines.push(arcEdges);

  // 2. ferrofluid_eruption (3 expanding rings + 8 radial ferrofluid spikes)
  const ferroLines: AnimatedMeshLine[] = [];
  for (let i = 0; i < 3; i++) {
    const r = 0.42 + i * 0.29;
    const pts = buildSectorArcRingPositions(r, groundY + i * 0.008, 0, TAU, 40);
    const ring = createAnimatedMeshLine(pts, {
      color: i === 1 ? S2_COBALT_BRIGHT : S2_COBALT_CYAN,
      linewidth: i === 2 ? 0.15 : 0.1,
      worldUnits: true,
      dashed: true,
      dashSize: 0.36,
      gapSize: 0.2,
      dashSpeed: 2.6 + i * 0.4,
      opacity: 0.9,
      resolution,
      name: `s2-ferro-ring-${i}`,
    });
    ferroEruptionGroup.add(ring.line);
    ferroLines.push(ring);
    lines.push(ring);
  }
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * TAU;
    const line = createAnimatedMeshLine(
      new Float32Array([
        Math.sin(theta) * 0.25,
        groundY + 0.012,
        Math.cos(theta) * 0.25,
        Math.sin(theta) * 1.05,
        groundY + 0.012,
        Math.cos(theta) * 1.05,
      ]),
      {
        color: S2_FERRO_VIOLET,
        linewidth: 0.09,
        worldUnits: true,
        dashed: true,
        dashSize: 0.25,
        gapSize: 0.14,
        dashSpeed: 3.4,
        opacity: 0.88,
        resolution,
        name: `s2-ferro-spike-${i}`,
      },
    );
    ferroEruptionGroup.add(line.line);
    ferroLines.push(line);
    lines.push(line);
  }

  // 3. sodium_crucible_beam (high-intensity parallel sodium rails + centerline along +Z forward)
  const beamLines: AnimatedMeshLine[] = [];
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
    sodiumBeamGroup.add(line.line);
    beamLines.push(line);
    lines.push(line);
  }

  // 4. magnetic_vortex (concentric pull rings + inward spiral spokes)
  const vortexLines: AnimatedMeshLine[] = [];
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
    vortexGroup.add(ring.line);
    vortexLines.push(ring);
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
    vortexGroup.add(line.line);
    vortexLines.push(line);
    lines.push(line);
  }

  // 5. slag_fissure (branching jagged molten cracks forward in cone along +Z)
  const fissureLines: AnimatedMeshLine[] = [];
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
    slagFissureGroup.add(line.line);
    fissureLines.push(line);
    lines.push(line);
  }

  // 6. rail_barrage (5 orbital impact reticles + forward lane rays along +Z)
  const barrageLines: AnimatedMeshLine[] = [];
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
    railBarrageGroup.add(reticle.line);
    barrageLines.push(reticle);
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
    railBarrageGroup.add(lane.line);
    barrageLines.push(lane);
    lines.push(lane);
  }

  const patternGroups: Record<Sector2CapstoneTelegraphPatternId, THREE.Group> = {
    cobalt_arc_sweep: arcSweepGroup,
    ferrofluid_eruption: ferroEruptionGroup,
    sodium_crucible_beam: sodiumBeamGroup,
    magnetic_vortex: vortexGroup,
    slag_fissure: slagFissureGroup,
    rail_barrage: railBarrageGroup,
  };

  const patternLines: Record<Sector2CapstoneTelegraphPatternId, readonly AnimatedMeshLine[]> = {
    cobalt_arc_sweep: arcLines,
    ferrofluid_eruption: ferroLines,
    sodium_crucible_beam: beamLines,
    magnetic_vortex: vortexLines,
    slag_fissure: fissureLines,
    rail_barrage: barrageLines,
  };

  let currentPattern: Sector2CapstoneTelegraphPatternId | null = null;
  let isDisposed = false;

  function applyVisibility(pattern: Sector2CapstoneTelegraphPatternId | null): void {
    for (let i = 0; i < SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS.length; i++) {
      const id = SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS[i];
      if (!id) continue;
      patternGroups[id].visible = id === pattern;
    }
    currentPattern = pattern;
  }

  function activate(
    pattern: Sector2CapstoneTelegraphPatternId,
    opts: Sector2CapstoneTelegraphActivateOptions = {},
  ): void {
    if (isDisposed) return;
    applyVisibility(pattern);
    const targetGroup = patternGroups[pattern];
    const x = finiteOr(opts.x, 0);
    const z = finiteOr(opts.z, 0);
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(2, finiteOr(opts.range, 6.5));
    const progress = clamp01(finiteOr(opts.progress, 0.5));
    const arcScale =
      typeof opts.arcRad === 'number' && Number.isFinite(opts.arcRad)
        ? Math.max(0.55, Math.min(1.65, opts.arcRad / (Math.PI * 0.85)))
        : 1;

    targetGroup.position.set(x, 0, z);
    targetGroup.rotation.set(0, angle, 0);
    if (pattern === 'cobalt_arc_sweep' || pattern === 'slag_fissure') {
      targetGroup.scale.set(range * arcScale, 1, range);
    } else {
      targetGroup.scale.set(range, 1, range);
    }

    const activeLines = patternLines[pattern];
    for (let i = 0; i < activeLines.length; i++) {
      activeLines[i]?.setProgress(Math.max(0.15, progress));
    }
  }

  return {
    group,
    patternGroups,
    lines,
    get disposed() {
      return isDisposed;
    },
    activate,
    syncLiveTelegraph(telegraph) {
      if (isDisposed) return;
      if (!telegraph?.active) {
        applyVisibility(null);
        return;
      }
      const pattern = resolveSector2CapstonePattern(telegraph.capstonePattern, telegraph.attack.pattern);
      activate(pattern, {
        x: telegraph.attack.originX,
        z: telegraph.attack.originZ,
        angle: telegraph.attack.angle,
        range: telegraph.attack.rangeMeters,
        arcRad: telegraph.attack.arcRad,
        progress: telegraph.progress,
      });
    },
    syncAttack(attack, patternHint, progress) {
      if (isDisposed) return;
      if (!attack) {
        applyVisibility(null);
        return;
      }
      const pattern = resolveSector2CapstonePattern(patternHint, attack.pattern);
      activate(pattern, {
        x: attack.originX,
        z: attack.originZ,
        angle: attack.angle,
        range: attack.rangeMeters,
        arcRad: attack.arcRad,
        progress: progress ?? 0.5,
      });
    },
    activePattern() {
      return currentPattern;
    },
    clear() {
      if (isDisposed) return;
      applyVisibility(null);
    },
    update(time: number) {
      if (isDisposed || !currentPattern) return;
      const safeTime = Number.isFinite(time) ? time : 0;
      const activeLines = patternLines[currentPattern];
      for (let i = 0; i < activeLines.length; i++) {
        activeLines[i]?.update(safeTime);
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < lines.length; i++) {
        lines[i]?.resize(width, height);
      }
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      applyVisibility(null);
      for (let i = 0; i < lines.length; i++) {
        lines[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}
