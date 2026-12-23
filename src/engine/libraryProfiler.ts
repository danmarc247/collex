/**
 * Per-Library Memory & CPU Profiler for the Debug Drawer (`LIBRARY LAB`).
 *
 * Tracks lightweight session CPU timings (`recordLibraryCpu`), isolated sample heap deltas
 * (using Chromium's `performance.memory` when available), live GPU VRAM attribution for `three`
 * via `getMemoryBudgetSnapshot()`, and static minified code-size baselines so developers can
 * inspect which library consumes memory and frame-time budget at a glance.
 *
 * Never imported by `src/sim/` and never mutates simulation state.
 */
import { LOADED_LIBRARIES, usageCount } from './libraryRegistry';

/** Minimal GPU asset VRAM stats shape supplied by `engine/assets/loader`. */
export interface AssetLoaderStatsSnapshot {
  readonly estimatedVramMB: number;
  readonly budgetMB: number;
}

export type AssetLoaderStatsProvider = () => AssetLoaderStatsSnapshot;

const DEFAULT_ASSET_LOADER_STATS: AssetLoaderStatsSnapshot = Object.freeze({
  estimatedVramMB: 0,
  budgetMB: 0,
});

let assetLoaderStatsProvider: AssetLoaderStatsProvider | null = null;

/** Registers a live GPU asset VRAM stats provider without creating an `engine <-> engine/assets` cycle. */
export function registerAssetLoaderStatsProvider(provider: AssetLoaderStatsProvider | null): void {
  assetLoaderStatsProvider = provider;
}

/** Browser Chromium `performance.memory` extension (non-standard, safely feature-detected). */
interface PerformanceMemoryLike {
  readonly usedJSHeapSize: number;
  readonly totalJSHeapSize: number;
  readonly jsHeapSizeLimit: number;
}

export interface LibraryCpuStats {
  calls: number;
  totalMs: number;
  lastMs: number;
  maxMs: number;
  lastHeapDeltaKb: number | null;
}

export interface LibraryProfileRow {
  readonly pkg: string;
  readonly version: string;
  readonly layer: string;
  readonly wiring: string;
  readonly estCodeKb: number;
  readonly liveVramMb: number;
  readonly calls: number;
  readonly timedCalls: number;
  readonly lastCpuMs: number;
  readonly avgCpuMs: number;
  readonly maxCpuMs: number;
  readonly totalCpuMs: number;
  readonly frameBudgetPct: number;
  readonly lastHeapDeltaKb: number | null;
}

export interface LibraryProfileSnapshot {
  readonly jsHeapUsedMb: number | null;
  readonly jsHeapTotalMb: number | null;
  readonly jsHeapLimitMb: number | null;
  readonly gpuVramUsedMb: number;
  readonly gpuVramBudgetMb: number;
  readonly totalEstCodeKb: number;
  readonly totalTrackedCpuMs: number;
  readonly rows: readonly LibraryProfileRow[];
}

/**
 * Baseline minified JS/font footprint per installed runtime library (KB, uncompressed minified).
 * Used alongside live `performance.memory` deltas and GPU VRAM telemetry so every library shows
 * its static memory floor even before a sample runs.
 */
export const LIBRARY_EST_CODE_KB: Readonly<Record<string, number>> = Object.freeze({
  three: 1180,
  'three.quarks': 165,
  'tsl-textures': 24,
  'camera-controls': 44,
  'three-mesh-bvh': 68,
  flatbush: 7,
  '@homie-rocks/scatter': 5,
  d3: 280,
  tone: 245,
  gsap: 72,
  yuka: 185,
  xstate: 64,
  inkjs: 88,
  zod: 56,
  'rot-js': 62,
  '@yantra-core/sutra': 38,
  'tracery-grammar': 24,
  koota: 18,
  'pure-rand': 14,
  'simplex-noise': 5,
  'stats-gl': 22,
  '@fontsource-variable/bodoni-moda': 98,
  '@fontsource/ibm-plex-mono': 43,
  '@fontsource/inter': 94,
  '@fontsource/noto-sans': 95,
  zustand: 4,
  nanoevents: 1,
  'idb-keyval': 2,
  zzfx: 2,
});

const FRAME_BUDGET_MS = 1000 / 60;
const MAX_TRACKED_PKGS = 64;
const cpuStats = new Map<string, LibraryCpuStats>();

/** Reads Chromium's `performance.memory.usedJSHeapSize` in bytes, or null when unsupported. */
export function readJsHeapBytes(): PerformanceMemoryLike | null {
  const perf = globalThis.performance as (Performance & { memory?: PerformanceMemoryLike }) | undefined;
  const mem = perf?.memory;
  if (!mem || !Number.isFinite(mem.usedJSHeapSize)) return null;
  return mem;
}

/** Records a measured CPU duration (ms) and optional JS heap delta (KB) for a library. */
export function recordLibraryCpu(pkg: string, durationMs: number, heapDeltaKb: number | null = null): void {
  if (!pkg || !Number.isFinite(durationMs) || durationMs < 0) return;
  let entry = cpuStats.get(pkg);
  if (!entry) {
    if (cpuStats.size >= MAX_TRACKED_PKGS) return;
    entry = { calls: 0, totalMs: 0, lastMs: 0, maxMs: 0, lastHeapDeltaKb: null };
    cpuStats.set(pkg, entry);
  }
  entry.calls += 1;
  entry.totalMs += durationMs;
  entry.lastMs = durationMs;
  if (durationMs > entry.maxMs) entry.maxMs = durationMs;
  if (heapDeltaKb !== null && Number.isFinite(heapDeltaKb)) {
    entry.lastHeapDeltaKb = heapDeltaKb;
  }
}

/** Measures an async function's wall-clock CPU time and JS heap delta, attributing both to `pkg`. */
export async function profileLibraryCall<T>(
  pkg: string,
  fn: () => Promise<T>,
): Promise<{ result: T; durationMs: number; heapDeltaKb: number | null }> {
  const heapBefore = readJsHeapBytes()?.usedJSHeapSize ?? null;
  const t0 = performance.now();
  const result = await fn();
  const durationMs = Math.max(0, performance.now() - t0);
  const heapAfter = readJsHeapBytes()?.usedJSHeapSize ?? null;
  const heapDeltaKb =
    heapBefore !== null && heapAfter !== null
      ? Math.round(((heapAfter - heapBefore) / 1024) * 10) / 10
      : null;
  recordLibraryCpu(pkg, durationMs, heapDeltaKb);
  return { result, durationMs, heapDeltaKb };
}

/** Clears accumulated per-library CPU & heap-delta counters (for tests or Debug Reset). */
export function resetLibraryProfiler(): void {
  cpuStats.clear();
}

/** Builds a complete snapshot of per-library memory, GPU VRAM, and CPU telemetry. */
export function snapshotLibraryProfile(): LibraryProfileSnapshot {
  const mem = readJsHeapBytes();
  const vram = assetLoaderStatsProvider ? assetLoaderStatsProvider() : DEFAULT_ASSET_LOADER_STATS;
  const gpuVramUsedMb = Math.round(vram.estimatedVramMB * 100) / 100;
  const gpuVramBudgetMb = Math.round(vram.budgetMB * 100) / 100;

  let totalEstCodeKb = 0;
  let totalTrackedCpuMs = 0;

  const rows: LibraryProfileRow[] = LOADED_LIBRARIES.map((lib) => {
    const estCodeKb = LIBRARY_EST_CODE_KB[lib.pkg] ?? 10;
    const liveVramMb = lib.pkg === 'three' ? gpuVramUsedMb : 0;
    totalEstCodeKb += estCodeKb;

    const stats = cpuStats.get(lib.pkg);
    const timedCalls = stats?.calls ?? 0;
    const totalCpuMs = stats?.totalMs ?? 0;
    const lastCpuMs = stats?.lastMs ?? 0;
    const maxCpuMs = stats?.maxMs ?? 0;
    const avgCpuMs = timedCalls > 0 ? totalCpuMs / timedCalls : 0;
    const frameBudgetPct = (avgCpuMs / FRAME_BUDGET_MS) * 100;
    totalTrackedCpuMs += totalCpuMs;

    return {
      pkg: lib.pkg,
      version: lib.version,
      layer: lib.layer,
      wiring: lib.wiring,
      estCodeKb,
      liveVramMb,
      calls: usageCount(lib.pkg),
      timedCalls,
      lastCpuMs,
      avgCpuMs,
      maxCpuMs,
      totalCpuMs,
      frameBudgetPct,
      lastHeapDeltaKb: stats?.lastHeapDeltaKb ?? null,
    };
  });

  return {
    jsHeapUsedMb: mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
    jsHeapTotalMb: mem ? Math.round((mem.totalJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
    jsHeapLimitMb: mem ? Math.round((mem.jsHeapSizeLimit / (1024 * 1024)) * 10) / 10 : null,
    gpuVramUsedMb,
    gpuVramBudgetMb,
    totalEstCodeKb,
    totalTrackedCpuMs: Math.round(totalTrackedCpuMs * 100) / 100,
    rows,
  };
}
