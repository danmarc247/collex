import type { TierName } from '../quality';
import {
  estimateLoopDecodedBytes,
  type MusicContext,
  type MusicFadeCurve,
  type MusicInstallment,
  type MusicLayerRole,
  type MusicLoopDef,
  type MusicManifest,
} from './musicManifest';

export const MUSIC_TIER_LIMITS = {
  low: { maxRamMB: 32, maxVoices: 4 },
  mid: { maxRamMB: 48, maxVoices: 8 },
  high: { maxRamMB: 64, maxVoices: 12 },
} as const;

export type MusicTier = keyof typeof MUSIC_TIER_LIMITS;

export interface MusicTierLimits {
  readonly maxRamMB: number;
  readonly maxVoices: number;
}

export const CONVERSATION_DUCK_DB = -6;

const BYTES_PER_MB = 1024 * 1024;
const TENSION_CROSSFADE_SPAN = 0.2;

const LAYER_ROLE_PRIORITY: Record<MusicLayerRole, number> = {
  bed: 6,
  boss_phase: 5,
  pulse: 4,
  percussion: 3,
  tension: 2,
  lead: 1,
};

export interface MusicPlanInput {
  readonly installment: MusicInstallment;
  readonly context: MusicContext;
  readonly tilesetId?: string;
  readonly tension: number;
  readonly bossPhase?: 1 | 2 | 3;
  readonly ducked: boolean;
  readonly barIndex: number;
  readonly seed: number;
}

export interface ActiveMusicLoopPlan {
  readonly id: string;
  readonly file: string;
  readonly installment: MusicInstallment;
  readonly context: MusicContext;
  readonly layerRole: MusicLayerRole;
  readonly variationGroup?: string;
  readonly gain: number;
  readonly tensionGain: number;
  readonly duckGain: number;
  readonly lufsTrimGain: number;
  readonly fadeInBeats: number;
  readonly fadeOutBeats: number;
  readonly fadeCurve: MusicFadeCurve;
  readonly bars: number;
  readonly beatsPerBar: number;
  readonly bpm: number;
}

export interface MusicPlanResult {
  readonly activeLoops: readonly ActiveMusicLoopPlan[];
  readonly evictLoopIds: readonly string[];
  readonly decodedRamBytes: number;
  readonly isNoop: boolean;
}

export interface DynamicMusicPlanner {
  plan(input: MusicPlanInput): MusicPlanResult;
  setTier(tier: TierName | MusicTier): void;
  getTierLimits(): MusicTierLimits;
  getResidentLoopIds(): readonly string[];
  getDecodedRamBytes(): number;
  reset(): void;
}

interface ResidentBufferEntry {
  readonly id: string;
  readonly installment: MusicInstallment;
  readonly bytes: number;
  lastUsedOrder: number;
}

interface VariationGroupState {
  loopId: string;
  startBar: number;
  endBar: number;
  step: number;
}

interface EvaluatedLoopCandidate {
  readonly loop: MusicLoopDef;
  readonly tensionGain: number;
  readonly duckGain: number;
  readonly lufsTrimGain: number;
  readonly gain: number;
  readonly installmentSpecificity: number;
  readonly tilesetSpecificity: number;
  readonly rolePriority: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/** Maps any device quality tier to its dynamic music RAM and voice limits. */
export function getMusicTierLimits(tier: TierName | MusicTier): MusicTierLimits {
  switch (tier) {
    case 'minimal':
    case 'low':
      return MUSIC_TIER_LIMITS.low;
    case 'mid':
      return MUSIC_TIER_LIMITS.mid;
    case 'high':
    case 'ultra':
      return MUSIC_TIER_LIMITS.high;
  }
}

/** Equal-power fade-in curve: sin(t * pi / 2) over [0, 1]. */
export function equalPowerFadeIn(t: number): number {
  const clamped = clamp01(t);
  if (clamped <= 0) return 0;
  if (clamped >= 1) return 1;
  return Math.sin(clamped * Math.PI * 0.5);
}

/** Equal-power fade-out curve: cos(t * pi / 2) over [0, 1]. */
export function equalPowerFadeOut(t: number): number {
  const clamped = clamp01(t);
  if (clamped <= 0) return 1;
  if (clamped >= 1) return 0;
  return Math.cos(clamped * Math.PI * 0.5);
}

/** Converts a dB gain offset (e.g. -6 dB ducking or LUFS trim) to a linear amplitude multiplier. */
export function dbToLinearGain(db: number): number {
  if (!Number.isFinite(db)) return 1;
  return 10 ** (db / 20);
}

function computeFadeGain(t: number, direction: 'in' | 'out', curve: MusicFadeCurve): number {
  const u = clamp01(t);
  switch (curve) {
    case 'equal_power':
      return direction === 'in' ? equalPowerFadeIn(u) : equalPowerFadeOut(u);
    case 'linear':
      return direction === 'in' ? u : 1 - u;
    case 'exp':
      return direction === 'in' ? u * u : (1 - u) * (1 - u);
  }
}

/**
 * Evaluates smooth fade-in/out gain across a loop's tensionRange [min, max].
 * Ranges anchored at 0.0 start at full gain until the top fade-out edge;
 * ranges anchored at 1.0 hold full gain past the bottom fade-in edge.
 */
export function computeTensionRangeGain(
  tension: number,
  tensionRange: readonly [number, number],
  fadeCurve: MusicFadeCurve = 'equal_power',
): number {
  const t = clamp01(tension);
  const [minT, maxT] = tensionRange;
  if (minT === 0 && maxT === 1) return 1;

  const span = maxT - minT;
  if (span <= 0) {
    return Math.abs(t - minT) < 1e-6 ? 1 : 0;
  }
  if (minT > 0 && t <= minT) return 0;
  if (maxT < 1 && t >= maxT) return 0;

  const inWidth = minT > 0 ? Math.min(TENSION_CROSSFADE_SPAN, maxT < 1 ? span * 0.5 : span) : 0;
  const outWidth = maxT < 1 ? Math.min(TENSION_CROSSFADE_SPAN, minT > 0 ? span * 0.5 : span) : 0;

  if (inWidth > 0 && t < minT + inWidth) {
    return computeFadeGain((t - minT) / inWidth, 'in', fadeCurve);
  }
  if (outWidth > 0 && t > maxT - outWidth) {
    return computeFadeGain((t - (maxT - outWidth)) / outWidth, 'out', fadeCurve);
  }
  return 1;
}

/** Deterministic 32-bit hash returning a float in [0, 1). */
function deterministicUnitFloat(seed: number, key: string, step: number): number {
  let h = (Math.trunc(seed) ^ Math.imul(Math.trunc(step) + 1, 0x9e3779b9)) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // SplitMix32 finalizer
  h = (h + 0x9e3779b9) >>> 0;
  let z = h;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  return z / 4_294_967_296;
}

function pickWeightedVariation(
  candidates: readonly EvaluatedLoopCandidate[],
  excludeId: string | null,
  seed: number,
  groupKey: string,
  step: number,
): EvaluatedLoopCandidate {
  const ordered = [...candidates].sort((a, b) => a.loop.id.localeCompare(b.loop.id));
  const pool =
    excludeId !== null && ordered.length > 1
      ? ordered.filter((candidate) => candidate.loop.id !== excludeId)
      : ordered;

  const first = pool[0];
  if (!first) {
    throw new Error('pickWeightedVariation requires at least one candidate');
  }
  if (pool.length === 1) {
    return first;
  }

  let totalWeight = 0;
  for (const candidate of pool) {
    totalWeight += Math.max(0, candidate.loop.weight);
  }

  const u = deterministicUnitFloat(seed, groupKey, step);
  if (totalWeight <= 0) {
    const idx = Math.min(pool.length - 1, Math.floor(u * pool.length));
    return pool[idx] ?? first;
  }

  let cursor = 0;
  const target = u * totalWeight;
  for (const candidate of pool) {
    cursor += Math.max(0, candidate.loop.weight);
    if (target < cursor) {
      return candidate;
    }
  }
  return pool[pool.length - 1] ?? first;
}

function isLoopEligible(loop: MusicLoopDef, input: MusicPlanInput): boolean {
  if (loop.context !== input.context) return false;
  if (loop.installment !== 'core' && loop.installment !== input.installment) return false;

  if (loop.tilesets && loop.tilesets.length > 0) {
    if (!input.tilesetId || !loop.tilesets.includes(input.tilesetId)) {
      return false;
    }
  }

  if (loop.bossPhase !== undefined && input.bossPhase !== undefined) {
    if (loop.bossPhase !== input.bossPhase) {
      return false;
    }
  }

  return true;
}

function compareCandidates(a: EvaluatedLoopCandidate, b: EvaluatedLoopCandidate): number {
  if (b.rolePriority !== a.rolePriority) return b.rolePriority - a.rolePriority;
  if (b.installmentSpecificity !== a.installmentSpecificity) {
    return b.installmentSpecificity - a.installmentSpecificity;
  }
  if (b.tilesetSpecificity !== a.tilesetSpecificity) {
    return b.tilesetSpecificity - a.tilesetSpecificity;
  }
  if (Math.abs(b.tensionGain - a.tensionGain) > 1e-6) {
    return b.tensionGain - a.tensionGain;
  }
  if (b.loop.weight !== a.loop.weight) return b.loop.weight - a.loop.weight;
  return a.loop.id.localeCompare(b.loop.id);
}

/**
 * Selects up to `maxVoices` candidates, ensuring distinct layer roles are covered first
 * (round-robin across roles in priority order) before stacking multiple loops of the same role.
 */
function selectWithinVoiceBudget(
  candidates: readonly EvaluatedLoopCandidate[],
  maxVoices: number,
): EvaluatedLoopCandidate[] {
  if (candidates.length <= maxVoices) {
    return [...candidates].sort(compareCandidates);
  }

  const buckets = new Map<MusicLayerRole, EvaluatedLoopCandidate[]>();
  for (const candidate of candidates) {
    const existing = buckets.get(candidate.loop.layerRole);
    if (existing) {
      existing.push(candidate);
    } else {
      buckets.set(candidate.loop.layerRole, [candidate]);
    }
  }

  const sortedRoles = [...buckets.keys()].sort((ra, rb) => LAYER_ROLE_PRIORITY[rb] - LAYER_ROLE_PRIORITY[ra]);
  for (const role of sortedRoles) {
    buckets.get(role)?.sort(compareCandidates);
  }

  const selected: EvaluatedLoopCandidate[] = [];
  let round = 0;
  while (selected.length < maxVoices) {
    let addedInRound = false;
    for (const role of sortedRoles) {
      if (selected.length >= maxVoices) break;
      const list = buckets.get(role);
      const item = list?.[round];
      if (item) {
        selected.push(item);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
}

function toActiveLoopPlan(candidate: EvaluatedLoopCandidate): ActiveMusicLoopPlan {
  const { loop } = candidate;
  return {
    id: loop.id,
    file: loop.file,
    installment: loop.installment,
    context: loop.context,
    layerRole: loop.layerRole,
    ...(loop.variationGroup !== undefined ? { variationGroup: loop.variationGroup } : {}),
    gain: candidate.gain,
    tensionGain: candidate.tensionGain,
    duckGain: candidate.duckGain,
    lufsTrimGain: candidate.lufsTrimGain,
    fadeInBeats: loop.fadeInBeats,
    fadeOutBeats: loop.fadeOutBeats,
    fadeCurve: loop.fadeCurve,
    bars: loop.bars,
    beatsPerBar: loop.beatsPerBar,
    bpm: loop.bpm,
  };
}

/**
 * Creates a pure, deterministic multi-loop music planner with tier voice caps,
 * equal-power tension crossfading, -6 dB ducking, variation-group rotation, and LRU RAM eviction.
 * When `manifest.loops` is empty, `plan()` returns a clean silent no-op without errors or fetches.
 */
export function createDynamicMusicPlanner(
  manifest: MusicManifest,
  tier: TierName | MusicTier = 'mid',
): DynamicMusicPlanner {
  let limits = getMusicTierLimits(tier);
  let accessOrder = 0;
  let lastSeed: number | null = null;
  const residentBuffers = new Map<string, ResidentBufferEntry>();
  const variationStates = new Map<string, VariationGroupState>();

  const computeDecodedRamBytes = (): number => {
    let total = 0;
    for (const entry of residentBuffers.values()) {
      total += entry.bytes;
    }
    return total;
  };

  const findLruEvictionCandidate = (
    protectedIds: ReadonlySet<string>,
    preferredAvoidIds: ReadonlySet<string>,
  ): ResidentBufferEntry | null => {
    let bestOutsidePreferred: ResidentBufferEntry | null = null;
    let bestAnyUnprotected: ResidentBufferEntry | null = null;

    for (const entry of residentBuffers.values()) {
      if (protectedIds.has(entry.id)) continue;
      if (!bestAnyUnprotected || entry.lastUsedOrder < bestAnyUnprotected.lastUsedOrder) {
        bestAnyUnprotected = entry;
      }
      if (!preferredAvoidIds.has(entry.id)) {
        if (!bestOutsidePreferred || entry.lastUsedOrder < bestOutsidePreferred.lastUsedOrder) {
          bestOutsidePreferred = entry;
        }
      }
    }

    return bestOutsidePreferred ?? bestAnyUnprotected;
  };

  return {
    plan(input: MusicPlanInput): MusicPlanResult {
      if (manifest.loops.length === 0) {
        return {
          activeLoops: [],
          evictLoopIds: [],
          decodedRamBytes: 0,
          isNoop: true,
        };
      }

      if (lastSeed !== null && lastSeed !== input.seed) {
        variationStates.clear();
      }
      lastSeed = input.seed;

      const evictLoopIds: string[] = [];

      // 1. Evict decoded buffers belonging to inactive numbered installments on switch.
      for (const entry of [...residentBuffers.values()]) {
        if (entry.installment !== 'core' && entry.installment !== input.installment) {
          residentBuffers.delete(entry.id);
          evictLoopIds.push(entry.id);
        }
      }

      // 2. Filter eligible loops and evaluate tension + ducking + LUFS trim gains.
      const duckGain = input.ducked ? dbToLinearGain(CONVERSATION_DUCK_DB) : 1;
      const tension = clamp01(input.tension);
      const barIndex = Math.max(0, Math.floor(Number.isFinite(input.barIndex) ? input.barIndex : 0));

      const ungrouped: EvaluatedLoopCandidate[] = [];
      const variationBuckets = new Map<string, EvaluatedLoopCandidate[]>();

      for (const loop of manifest.loops) {
        if (!isLoopEligible(loop, input)) continue;

        const tensionGain = computeTensionRangeGain(tension, loop.tensionRange, loop.fadeCurve);
        if (tensionGain <= 0) continue;

        const lufsTrimGain = dbToLinearGain(loop.lufsTrimDb);
        const gain = Math.max(0, tensionGain * duckGain * lufsTrimGain);

        const evaluated: EvaluatedLoopCandidate = {
          loop,
          tensionGain,
          duckGain,
          lufsTrimGain,
          gain,
          installmentSpecificity: loop.installment === input.installment ? 1 : 0,
          tilesetSpecificity:
            input.tilesetId !== undefined && loop.tilesets?.includes(input.tilesetId) ? 1 : 0,
          rolePriority: LAYER_ROLE_PRIORITY[loop.layerRole],
        };

        if (loop.variationGroup) {
          const bucket = variationBuckets.get(loop.variationGroup);
          if (bucket) {
            bucket.push(evaluated);
          } else {
            variationBuckets.set(loop.variationGroup, [evaluated]);
          }
        } else {
          ungrouped.push(evaluated);
        }
      }

      // 3. Resolve each variation group to a single loop, rotating after `bars` without immediate repeats.
      const resolvedVariations: EvaluatedLoopCandidate[] = [];
      for (const [groupName, groupCandidates] of variationBuckets.entries()) {
        const stateKey = `${String(input.installment)}::${input.context}::${groupName}`;
        const existingState = variationStates.get(stateKey);

        let chosen: EvaluatedLoopCandidate | undefined;
        if (existingState && barIndex >= existingState.startBar && barIndex < existingState.endBar) {
          chosen = groupCandidates.find((c) => c.loop.id === existingState.loopId);
        }

        if (!chosen) {
          const isRewind = existingState !== undefined && barIndex < existingState.startBar;
          const nextStep = !existingState || isRewind ? 0 : existingState.step + 1;
          const excludeId = !existingState || isRewind ? null : existingState.loopId;
          chosen = pickWeightedVariation(groupCandidates, excludeId, input.seed, stateKey, nextStep);
          variationStates.set(stateKey, {
            loopId: chosen.loop.id,
            startBar: barIndex,
            endBar: barIndex + chosen.loop.bars,
            step: nextStep,
          });
        }

        resolvedVariations.push(chosen);
      }

      // 4. Enforce tier maxVoices cap with balanced layer-role coverage.
      const selectedCandidates = selectWithinVoiceBudget(
        [...ungrouped, ...resolvedVariations],
        limits.maxVoices,
      );

      // 5. Enforce decoded AudioBuffer LRU residency under maxRamMB.
      const maxRamBytes = limits.maxRamMB * BYTES_PER_MB;
      const desiredIds = new Set(selectedCandidates.map((c) => c.loop.id));
      const admittedIds = new Set<string>();
      const activeLoops: ActiveMusicLoopPlan[] = [];

      for (const candidate of selectedCandidates) {
        const loopId = candidate.loop.id;
        const existing = residentBuffers.get(loopId);
        if (existing) {
          existing.lastUsedOrder = ++accessOrder;
          admittedIds.add(loopId);
          activeLoops.push(toActiveLoopPlan(candidate));
          continue;
        }

        const bytes = estimateLoopDecodedBytes(candidate.loop);
        if (bytes > maxRamBytes) {
          continue;
        }

        while (computeDecodedRamBytes() + bytes > maxRamBytes) {
          const victim = findLruEvictionCandidate(admittedIds, desiredIds);
          if (!victim) break;
          residentBuffers.delete(victim.id);
          evictLoopIds.push(victim.id);
        }

        if (computeDecodedRamBytes() + bytes <= maxRamBytes) {
          residentBuffers.set(loopId, {
            id: loopId,
            installment: candidate.loop.installment,
            bytes,
            lastUsedOrder: ++accessOrder,
          });
          admittedIds.add(loopId);
          activeLoops.push(toActiveLoopPlan(candidate));
        }
      }

      return {
        activeLoops,
        evictLoopIds,
        decodedRamBytes: computeDecodedRamBytes(),
        isNoop: false,
      };
    },

    setTier(nextTier: TierName | MusicTier): void {
      limits = getMusicTierLimits(nextTier);
      const maxRamBytes = limits.maxRamMB * BYTES_PER_MB;
      const emptySet = new Set<string>();
      while (computeDecodedRamBytes() > maxRamBytes) {
        const victim = findLruEvictionCandidate(emptySet, emptySet);
        if (!victim) break;
        residentBuffers.delete(victim.id);
      }
    },

    getTierLimits(): MusicTierLimits {
      return limits;
    },

    getResidentLoopIds(): readonly string[] {
      return [...residentBuffers.keys()];
    },

    getDecodedRamBytes(): number {
      return computeDecodedRamBytes();
    },

    reset(): void {
      residentBuffers.clear();
      variationStates.clear();
      accessOrder = 0;
      lastSeed = null;
    },
  };
}
