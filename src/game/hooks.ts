import type { Actions } from '../sim/actions';
import type { SimSummary } from '../sim/sim';

export interface GameSnapshot extends Omit<SimSummary, 'flow'> {
  /** App flow: title, playing, paused or dead. */
  flow: string;
  backend: 'webgpu' | 'webgl2';
  drawCalls: number;
  triangles: number;
}

export interface BenchStats {
  mean: number;
  p95: number;
  worst: number;
}

export interface BenchResult {
  cpuMs: BenchStats;
  frameMs: BenchStats;
  drawCalls: number;
  triangles: number;
}

/** Test hooks, present with ?test=1 or in dev. See AGENTS.md, Architecture in brief. */
export interface GameHooks {
  ready: boolean;
  error: string | null;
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
}

export interface Probe {
  /** Nearest living enemy to the player, or null. */
  enemy: { x: number; z: number; dist: number; awake: boolean } | null;
  /** Stations of the level with their distance to the player. */
  stations: { kind: string; x: number; z: number; dist: number }[];
  exitOpen: boolean;
  openStation: string | null;
  /** The Collapse sequence: phase and seconds since it began, or null when it is not running. */
  collapse: { phase: string; t: number } | null;
}

declare global {
  interface Window {
    __game?: GameHooks;
  }
}

export function stats(values: number[]): BenchStats {
  if (values.length === 0) return { mean: 0, p95: 0, worst: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, v) => s + v, 0) / sorted.length;
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
  return { mean, p95, worst: sorted[sorted.length - 1] ?? 0 };
}
