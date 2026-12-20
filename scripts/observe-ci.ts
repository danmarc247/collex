import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type PredictionAccuracyScore,
  type PredictionManifest,
  type RolloutStage,
  runFrictionComparativeExperiment,
  scorePredictionAccuracy,
  validatePredictionManifest,
} from './prediction-observatory.ts';

type Result = { id: string; status: 'passed' | 'failed'; durationMs: number };

export const ROLLOUT_STAGES: readonly RolloutStage[] = [
  'observe',
  'compare',
  'advise',
  'enforce',
  'optimize',
] as const;

export interface SemanticPredictionSummary {
  change: string;
  stage: RolloutStage;
  impactRecall: number;
  impactPrecision: number;
  unexpectedChanges: string[];
  missedEffects: string[];
  unknownConcepts: string[];
}

export interface RolloutDecision {
  stage: RolloutStage;
  shouldCompare: boolean;
  shouldAdvise: boolean;
  shouldEnforce: boolean;
  shouldOptimize: boolean;
  shouldFailOnUnexpectedChange: boolean;
}

export function resolveRolloutStage(raw?: string): RolloutStage {
  const normalized = (raw ?? 'observe').trim().toLowerCase();
  if ((ROLLOUT_STAGES as readonly string[]).includes(normalized)) {
    return normalized as RolloutStage;
  }
  throw new Error(`Invalid rollout stage "${raw}". Expected one of: ${ROLLOUT_STAGES.join(', ')}`);
}

export function evaluateRolloutStage(
  stage: RolloutStage,
  predictionSummary?: SemanticPredictionSummary | null,
): RolloutDecision {
  const idx = ROLLOUT_STAGES.indexOf(stage);
  const shouldCompare = idx >= ROLLOUT_STAGES.indexOf('compare');
  const shouldAdvise = idx >= ROLLOUT_STAGES.indexOf('advise');
  const shouldEnforce = idx >= ROLLOUT_STAGES.indexOf('enforce');
  const shouldOptimize = idx >= ROLLOUT_STAGES.indexOf('optimize');
  const hasUnexpected = (predictionSummary?.unexpectedChanges.length ?? 0) > 0;
  return {
    stage,
    shouldCompare,
    shouldAdvise,
    shouldEnforce,
    shouldOptimize,
    shouldFailOnUnexpectedChange: shouldEnforce && hasUnexpected,
  };
}

export function formatSemanticPredictionSummary(
  manifest: PredictionManifest,
  score: PredictionAccuracyScore,
  stage: RolloutStage,
): SemanticPredictionSummary {
  return {
    change: manifest.change,
    stage,
    impactRecall: score.impactRecall,
    impactPrecision: score.impactPrecision,
    unexpectedChanges: score.unexpectedChanges,
    missedEffects: score.missedEffects,
    unknownConcepts: score.unknownConcepts,
  };
}

export function compareChecks(selected: string[], results: Result[]) {
  const extra = results.filter((r) => !selected.includes(r.id));
  return {
    unobserved: selected.filter((id) => !results.some((r) => r.id === id)),
    missedFailures: extra.filter((r) => r.status === 'failed').map((r) => r.id),
    additionalPasses: extra.filter((r) => r.status === 'passed').map((r) => r.id),
    measuredMs: results.reduce((n, r) => n + r.durationMs, 0),
    selectedMs: results.filter((r) => selected.includes(r.id)).reduce((n, r) => n + r.durationMs, 0),
  };
}

function loadOptionalSemanticPrediction(stage: RolloutStage): SemanticPredictionSummary | null {
  const manifestPath = process.env.PREDICTION_MANIFEST;
  if (!manifestPath || !fs.existsSync(manifestPath)) return null;
  const manifest = validatePredictionManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
  const effectiveStage = manifest.rolloutStage ?? stage;
  const experiment = runFrictionComparativeExperiment({
    seeds: manifest.seeds,
    steps: manifest.steps,
  });
  const score = scorePredictionAccuracy(manifest, experiment.observations);
  return formatSemanticPredictionSummary(manifest, score, effectiveStage);
}

function main() {
  const [action, id, command, ...args] = process.argv.slice(2);
  const base = process.env.IMPACT_BASE;
  const rolloutStage = resolveRolloutStage(process.env.OBSERVE_ROLLOUT_STAGE);
  const dir = path.join(process.env.RUNNER_TEMP ?? '.nx', 'impact-observation');
  fs.mkdirSync(dir, { recursive: true });
  const prediction = path.join(dir, 'prediction.json');
  const log = path.join(dir, 'checks.jsonl');
  const start = performance.now();
  if (action === 'predict') {
    fs.writeFileSync(log, '');
    const run = spawnSync(
      process.execPath,
      ['scripts/impact-plan.ts', '--json', '--base', base || 'missing-ci-base'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const data = run.status === 0 ? JSON.parse(run.stdout) : null;
    const fingerprint = data ? createHash('sha256').update(JSON.stringify(data.input)).digest('hex') : null;
    fs.writeFileSync(
      prediction,
      JSON.stringify({
        revision: process.env.GITHUB_SHA,
        base,
        rolloutStage,
        fingerprint,
        planningMs: Math.round(performance.now() - start),
        data,
      }),
    );
    if (!data) throw Error('Advisory prediction unavailable');
  } else if (action === 'run' && command && id) {
    // Arguments are literal workflow commands. Policy never controls CI execution.
    const run = spawnSync(command, args, { stdio: 'inherit' });
    fs.appendFileSync(
      log,
      `${JSON.stringify({
        id,
        status: run.status === 0 ? 'passed' : 'failed',
        durationMs: Math.round(performance.now() - start),
      })}\n`,
    );
    process.exitCode = run.status ?? 1;
  } else if (action === 'report') {
    const results: Result[] = fs.existsSync(log)
      ? fs
          .readFileSync(log, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l))
      : [];
    const p = fs.existsSync(prediction) ? JSON.parse(fs.readFileSync(prediction, 'utf8')) : {};
    const plan = p.data?.plan;
    const comparable =
      plan &&
      p.data.input.git_head === process.env.GITHUB_SHA &&
      !p.data.input.execution_context.missing_tools.includes('git_base');
    const semanticPrediction = loadOptionalSemanticPrediction(rolloutStage);
    const rollout = evaluateRolloutStage(semanticPrediction?.stage ?? rolloutStage, semanticPrediction);
    const summary = {
      revision: p.revision,
      base: p.base,
      rolloutStage: rollout.stage,
      rollout,
      fingerprint: p.fingerprint,
      planningMs: p.planningMs,
      classification: plan?.impact_classification ?? 'unavailable',
      unresolved: plan?.unresolved_dependencies.length,
      decisions: plan?.required_human_decisions.length,
      results,
      comparison: comparable ? compareChecks(plan.required_checks, results) : null,
      ...(semanticPrediction ? { semanticPrediction } : {}),
    };
    const json = JSON.stringify(summary, null, 2);
    fs.writeFileSync(path.join(dir, 'comparison.json'), json);
    console.log(json);
    if (process.env.GITHUB_STEP_SUMMARY)
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `## Verification observation\n\n    ${json.replaceAll('\n', '\n    ')}\n`,
      );
    if (!comparable) throw Error('Missing prediction, base or matching revision');
    if (rollout.shouldFailOnUnexpectedChange) {
      throw Error(
        `Rollout stage "${rollout.stage}" failed on unexpected semantic changes: ${semanticPrediction?.unexpectedChanges.join(', ')}`,
      );
    }
  } else throw Error('Expected predict, run <id> <command> or report');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
