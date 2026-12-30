import type { summarizeForHooks } from '../sim/summary';
import type { Actions } from '../sim/world/actions';

export interface GameSnapshot extends Omit<ReturnType<typeof summarizeForHooks>, 'flow'> {
  /** App flow: title, playing, paused or dead. */
  flow: string;
  backend: 'webgpu' | 'webgl2';
  drawCalls: number;
  triangles: number;
}

export interface BenchStats {
  mean: number;
  median: number;
  p95: number;
  worst: number;
}

export interface GpuBenchStats extends BenchStats {
  /** Width of the middle half of the frames, in ms. */
  spread: number;
}

export interface BenchResult {
  /** Resolution governor multiplier after the final frame, before the tier and device pixel ratio. */
  adaptiveScale: number;
  /** Time in the fixed step, excluding render sync and draw submission. */
  simStepMs: BenchStats;
  /** Requested frames for which the renderer submitted at least one draw. */
  renderedFrames: number;
  peakDrawCalls: number;
  cpuMs: BenchStats;
  frameMs: BenchStats;
  /** Time of the graphics card for a frame, or the words that say this browser cannot time it. */
  gpuMs: GpuBenchStats | 'not available';
  drawCalls: number;
  triangles: number;
  /** Exact counts after the last bench frame: what the frame holds and at what size it renders. */
  counts?: BenchCounts;
}

export interface BenchCounts {
  /** Objects reachable from the scene root, and skinned meshes among them. */
  objects: number;
  skinned: number;
  geometries: number;
  textures: number;
  /** Drawing buffer size in device pixels, the renderer's pixel ratio, and scene-pass MSAA samples. */
  width: number;
  height: number;
  pixelRatio: number;
  samples: number;
}

/** Test hooks, present with ?test=1 or in dev. See AGENTS.md, Architecture in brief. */
export interface GameHooks {
  ready: boolean;
  error: string | null;
  /** Uncaught errors and rejected promises since the game was ready. Logged, not fatal. */
  faults: number;
  snapshot(): GameSnapshot;
  /** Advances the simulation only. Synchronous. */
  step(n: number): void;
  /** Steps once, then renders on the next animation frame. */
  frame(): Promise<void>;
  setActions(a: Partial<Actions>): void;
  /** Switches to a named fixed camera and renders once. */
  setCamera(name: string): Promise<void>;
  /** Returns frame statistics. Never stored in the snapshot. */
  bench(frames: number): Promise<BenchResult>;
  /** Where things are, for scripted play in tests and screenshots. Not part of the snapshot. */
  probe(): Probe;
  /** Stores the character now. With ?test=1 only together with &save=1. */
  save(): Promise<void>;
}

export interface Probe {
  grade?: { saturation: number; blend: number; lift: readonly number[] };
  /** Nearest living enemy to the player, or null. */
  enemy: { x: number; z: number; dist: number; awake: boolean } | null;
  /** Stations of the level with their distance to the player. */
  stations: { kind: string; x: number; z: number; dist: number }[];
  exitOpen: boolean;
  openStation: string | null;
  /** Optional Outpost-04 world-space Compliance Terminal state when present. */
  worldTerminal?: {
    state: string;
    menu: string;
    x: number;
    z: number;
    dist: number;
    captured: boolean;
    drawCallsBudget: number;
  } | null;
}

declare global {
  interface Window {
    __game?: GameHooks;
  }
}

export function stats(values: number[]): BenchStats {
  if (values.length === 0) return { mean: 0, median: 0, p95: 0, worst: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, v) => s + v, 0) / sorted.length;
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return { mean, median, p95, worst: sorted[sorted.length - 1] ?? 0 };
}
