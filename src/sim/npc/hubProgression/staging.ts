/** How the outpost changes with progress: crates, knowledge, countermeasures. */
import { z } from 'zod';

export const STAGING_EVOLUTION_CONSTANTS = Object.freeze({
  crateRunThresholds: Object.freeze([1, 2, 4, 7, 10, 15] as const),
  maxStackedCrates: 6,
  crateBatchSerial: 'BATCH-04-K4',
  chronometerLockedReadout: '04:04',
  chronometerKnowThreshold: 25,
  chronometerDeathThreshold: 2,
  countermeasureDeathThreshold: 1,
  knowledgeBandUneasy: 25,
  knowledgeBandCertain: 55,
});

export type KnowledgeBand = 0 | 1 | 2;
export type CountermeasureTier = 0 | 1 | 2 | 3;

export interface StagingEvolutionInput {
  readonly deaths: number;
  readonly runs: number;
  readonly know: number;
}

export const StagingEvolutionSchema = z.object({
  deaths: z.number().int().min(0),
  runs: z.number().int().min(0),
  know: z.number().min(0).max(100),
  knowledgeBand: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  stackedCrateCount: z.number().int().min(0).max(STAGING_EVOLUTION_CONSTANTS.maxStackedCrates),
  identicalBatchSerial: z.string().min(1),
  identicalBatchAnomaly: z.boolean(),
  chronometerFrozen: z.boolean(),
  chronometerDisplay: z.string().min(1),
  accumulatedShiftMinutes: z.number().int().min(0),
  accumulatedShiftLabel: z.string().min(1),
  countermeasureHighlight: z.boolean(),
  countermeasureTier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  countermeasureLabel: z.string().min(1),
  anomalySummaryLabel: z.string().min(1),
});

export type StagingEvolutionState = z.infer<typeof StagingEvolutionSchema>;

function computeStackedCrateCount(runs: number): number {
  let count = 0;
  for (const milestone of STAGING_EVOLUTION_CONSTANTS.crateRunThresholds) {
    if (runs >= milestone) {
      count += 1;
    }
  }
  return Math.min(STAGING_EVOLUTION_CONSTANTS.maxStackedCrates, count);
}

function computeKnowledgeBand(know: number): KnowledgeBand {
  if (know >= STAGING_EVOLUTION_CONSTANTS.knowledgeBandCertain) return 2;
  if (know >= STAGING_EVOLUTION_CONSTANTS.knowledgeBandUneasy) return 1;
  return 0;
}

function computeCountermeasureTier(deaths: number): CountermeasureTier {
  if (deaths >= 6) return 3;
  if (deaths >= 3) return 2;
  if (deaths >= STAGING_EVOLUTION_CONSTANTS.countermeasureDeathThreshold) return 1;
  return 0;
}

function formatShiftMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}H ${String(mins).padStart(2, '0')}M`;
}

/**
 * Deterministically derives Outpost-04 environmental evolution cues from `(deaths, runs, know)`.
 * Uses pure threshold arithmetic — zero randomness, zero wall-clock reads, zero theatrical terms.
 */
export function computeStagingEvolution(input: StagingEvolutionInput): Readonly<StagingEvolutionState> {
  const deaths = Number.isFinite(input.deaths) ? Math.max(0, Math.floor(input.deaths)) : 0;
  const runs = Number.isFinite(input.runs) ? Math.max(0, Math.floor(input.runs)) : 0;
  const know = Number.isFinite(input.know) ? Math.max(0, Math.min(100, input.know)) : 0;

  const knowledgeBand = computeKnowledgeBand(know);
  const stackedCrateCount = computeStackedCrateCount(runs);
  const identicalBatchAnomaly = stackedCrateCount >= 2;

  const chronometerFrozen =
    know >= STAGING_EVOLUTION_CONSTANTS.chronometerKnowThreshold ||
    deaths >= STAGING_EVOLUTION_CONSTANTS.chronometerDeathThreshold;

  const accumulatedShiftMinutes = runs * 14 + deaths * 9;
  const accumulatedShiftLabel = chronometerFrozen
    ? `SHIFT LOG // ${formatShiftMinutes(accumulatedShiftMinutes)} ELAPSED [CHRONOMETER LOCKED ${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout}]`
    : `SHIFT LOG // ${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout} NOMINAL`;

  const chronometerDisplay = chronometerFrozen
    ? `${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout} // +${formatShiftMinutes(accumulatedShiftMinutes)}`
    : STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout;

  const countermeasureTier = computeCountermeasureTier(deaths);
  const countermeasureHighlight = countermeasureTier > 0;

  const countermeasureLabel =
    countermeasureTier === 0
      ? 'REQUISITION RACK // STANDARD LOADOUT'
      : countermeasureTier === 1
        ? 'REQUISITION RACK // COUNTERMEASURE STOCK FLAGGED'
        : countermeasureTier === 2
          ? 'REQUISITION RACK // REINFORCED SEALING & BALLAST READY'
          : 'REQUISITION RACK // FULL HAZARD COUNTERMEASURE SUITE';

  const anomalySummaryLabel =
    knowledgeBand === 0 && !countermeasureHighlight && !identicalBatchAnomaly
      ? 'OUTPOST-04 // SUPPLY MANIFEST NOMINAL'
      : knowledgeBand === 2
        ? `OUTPOST-04 // IDENTICAL BATCHES x${stackedCrateCount} | CHRONOMETER DESYNC`
        : `OUTPOST-04 // ${stackedCrateCount} CRATE STACKS | ${countermeasureHighlight ? 'COUNTERMEASURES ACTIVE' : 'MANIFEST DRIFT'}`;

  return Object.freeze(
    StagingEvolutionSchema.parse({
      deaths,
      runs,
      know,
      knowledgeBand,
      stackedCrateCount,
      identicalBatchSerial: STAGING_EVOLUTION_CONSTANTS.crateBatchSerial,
      identicalBatchAnomaly,
      chronometerFrozen,
      chronometerDisplay,
      accumulatedShiftMinutes,
      accumulatedShiftLabel,
      countermeasureHighlight,
      countermeasureTier,
      countermeasureLabel,
      anomalySummaryLabel,
    }),
  );
}
