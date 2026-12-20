#!/usr/bin/env node
/**
 * Verification Evidence Ledger Collector & Evaluator (`scripts/evidence-collect.ts`).
 *
 * - Validates immutable claim evidence records against `engineering/schemas/claim-evidence.schema.json`
 * - Computes deterministic 5-part SHA-256 dependency digests
 *   (`implementation`, `test`, `specification`, `semanticGraph`, `toolchain`)
 * - Derives 7-state claim validity (`verified`, `missing`, `stale`, `failed`,
 *   `inconclusive`, `manual_required`, `superseded`) without mutating historical records
 * - Adapts Vitest `--reporter=json` reports and optional test-only simulation observations
 *   into schema-validated evidence manifests (zero production `src/sim/` side effects)
 *
 * CLI:
 *   node scripts/evidence-collect.ts --from-vitest <json-path> --out <manifest-path>
 *   node scripts/evidence-collect.ts --validate <manifest-path>
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export type VerificationKind = 'vitest' | 'opa' | 'playwright' | 'manual';
export type VerificationResult = 'passed' | 'failed' | 'skipped' | 'inconclusive';

export type ClaimValidityState =
  'verified' | 'missing' | 'stale' | 'failed' | 'inconclusive' | 'manual_required' | 'superseded';

export const CLAIM_VALIDITY_STATES: readonly ClaimValidityState[] = [
  'verified',
  'missing',
  'stale',
  'failed',
  'inconclusive',
  'manual_required',
  'superseded',
] as const;

export type DependencyBucket = 'implementation' | 'test' | 'specification' | 'semanticGraph' | 'toolchain';

export const DEPENDENCY_BUCKETS: readonly DependencyBucket[] = [
  'implementation',
  'test',
  'specification',
  'semanticGraph',
  'toolchain',
] as const;

export interface DependencyDigests {
  implementation: string;
  test: string;
  specification: string;
  semanticGraph: string;
  toolchain: string;
}

export interface SimulationObservation {
  test: string;
  seed: number;
  step: number;
  event: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
}

export interface ClaimVerification {
  kind: VerificationKind;
  file: string;
  test: string;
  result: VerificationResult;
}

export interface ClaimInputs {
  seed?: number;
  steps?: number;
  observations?: SimulationObservation[];
}

export interface ClaimProvenance {
  runner: string;
  run: string;
}

export interface ManualApproval {
  approver: string;
  approved_at: string;
  note: string;
}

export interface ClaimEvidenceRecord {
  schema_version: '1.0.0';
  id: string;
  claim: string;
  scenario: string;
  bead?: string;
  revision: string;
  recorded_at: string;
  verification: ClaimVerification;
  inputs?: ClaimInputs;
  dependencies: DependencyDigests;
  provenance: ClaimProvenance;
  manual_approval?: ManualApproval;
  superseded_by?: string;
}

export interface ClaimEvidenceManifest {
  schema_version: '1.0.0';
  generated_at: string;
  revision: string;
  records: ClaimEvidenceRecord[];
}

export interface ComputeDependencyDigestsInput {
  implementationFiles?: readonly string[];
  testFiles?: readonly string[];
  specificationFiles?: readonly string[];
  semanticGraphFile?: string;
  toolchainFiles?: readonly string[];
  cwd?: string;
}

export interface DeriveClaimStateOptions {
  manualRequired?: boolean;
  supersededBy?: string;
}

export interface DerivedClaimState {
  state: ClaimValidityState;
  changedDigests: DependencyBucket[];
  reasons: string[];
}

export interface VitestAssertionResult {
  ancestorTitles?: string[];
  fullName?: string;
  title: string;
  status: string;
}

export interface VitestTestResult {
  name: string;
  status?: string;
  assertionResults?: VitestAssertionResult[];
}

export interface VitestJsonReport {
  success?: boolean;
  startTime?: number;
  testResults: VitestTestResult[];
}

export interface AdaptVitestReportOptions {
  cwd?: string;
  revision?: string;
  recordedAt?: string;
  runner?: string;
  run?: string;
  bead?: string;
  implementationFiles?: readonly string[];
  specificationFiles?: readonly string[];
  semanticGraphFile?: string;
  toolchainFiles?: readonly string[];
  dependencies?: DependencyDigests;
  observations?: readonly SimulationObservation[];
  seed?: number;
  steps?: number;
}

export interface ObservationCollector {
  record: (observation: SimulationObservation) => void;
  list: () => readonly SimulationObservation[];
  forTest: (testName: string) => SimulationObservation[];
  clear: () => void;
}

const claimSchemaUrl = new URL('../engineering/schemas/claim-evidence.schema.json', import.meta.url);
const claimSchema = z.fromJSONSchema(JSON.parse(fs.readFileSync(claimSchemaUrl, 'utf8')));

export function validateClaimEvidence(value: unknown): ClaimEvidenceRecord {
  return claimSchema.parse(value) as ClaimEvidenceRecord;
}

export function validateClaimEvidenceManifest(value: unknown): ClaimEvidenceRecord[] {
  if (Array.isArray(value)) {
    return value.map((item) => validateClaimEvidence(item));
  }
  if (
    value &&
    typeof value === 'object' &&
    'records' in value &&
    Array.isArray((value as { records: unknown }).records)
  ) {
    const manifest = value as { schema_version?: unknown; records: unknown[] };
    if (manifest.schema_version !== '1.0.0') {
      throw new Error(`Unsupported manifest schema_version: ${String(manifest.schema_version)}`);
    }
    return manifest.records.map((item) => validateClaimEvidence(item));
  }
  return [validateClaimEvidence(value)];
}

function toPosix(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '');
}

function normalizeRelativePath(filePath: string, cwd: string): string {
  if (path.isAbsolute(filePath)) {
    return toPosix(path.relative(cwd, filePath));
  }
  return toPosix(filePath);
}

function hashFileBucket(bucket: DependencyBucket, files: readonly string[], cwd: string): string {
  const hash = createHash('sha256');
  const normalized = [
    ...new Set(files.filter((f) => f.trim().length > 0).map((f) => normalizeRelativePath(f, cwd))),
  ].sort();

  if (normalized.length === 0) {
    hash.update(`empty:${bucket}\0`);
    return hash.digest('hex');
  }

  for (const rel of normalized) {
    const full = path.resolve(cwd, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      const content = fs.readFileSync(full);
      hash.update(`file:${rel}\0${content.byteLength}\0`);
      hash.update(content);
      hash.update('\0');
    } else {
      hash.update(`missing:${rel}\0`);
    }
  }

  return hash.digest('hex');
}

export function computeDependencyDigests(input: ComputeDependencyDigestsInput = {}): DependencyDigests {
  const cwd = input.cwd ?? process.cwd();
  const semanticFiles = input.semanticGraphFile ? [input.semanticGraphFile] : [];

  return {
    implementation: hashFileBucket('implementation', input.implementationFiles ?? [], cwd),
    test: hashFileBucket('test', input.testFiles ?? [], cwd),
    specification: hashFileBucket('specification', input.specificationFiles ?? [], cwd),
    semanticGraph: hashFileBucket('semanticGraph', semanticFiles, cwd),
    toolchain: hashFileBucket('toolchain', input.toolchainFiles ?? [], cwd),
  };
}

export function deriveClaimState(
  record: ClaimEvidenceRecord | null | undefined,
  currentDigests: DependencyDigests,
  opts: DeriveClaimStateOptions = {},
): DerivedClaimState {
  const supersededBy = opts.supersededBy ?? record?.superseded_by;
  if (supersededBy) {
    return {
      state: 'superseded',
      changedDigests: [],
      reasons: [`Claim superseded by ${supersededBy}`],
    };
  }

  if (!record) {
    return {
      state: 'missing',
      changedDigests: [],
      reasons: ['No evidence record exists for this claim'],
    };
  }

  const validated = validateClaimEvidence(record);
  const changedDigests: DependencyBucket[] = [];
  for (const bucket of DEPENDENCY_BUCKETS) {
    if (validated.dependencies[bucket] !== currentDigests[bucket]) {
      changedDigests.push(bucket);
    }
  }
  const digestReasons = changedDigests.map(
    (bucket) =>
      `Dependency digest changed: ${bucket} (recorded=${validated.dependencies[bucket].slice(0, 12)}, current=${currentDigests[bucket].slice(0, 12)})`,
  );

  if (validated.verification.result === 'failed') {
    return {
      state: 'failed',
      changedDigests,
      reasons: [
        `Verification failed in ${validated.verification.file} (${validated.verification.test})`,
        ...digestReasons,
      ],
    };
  }

  if (validated.verification.result === 'inconclusive' || validated.verification.result === 'skipped') {
    return {
      state: 'inconclusive',
      changedDigests,
      reasons: [
        `Verification result is ${validated.verification.result} and did not assert the claim`,
        ...digestReasons,
      ],
    };
  }

  if (changedDigests.length > 0) {
    return {
      state: 'stale',
      changedDigests,
      reasons: digestReasons,
    };
  }

  if (opts.manualRequired && !validated.manual_approval) {
    return {
      state: 'manual_required',
      changedDigests: [],
      reasons: ['Claim requires explicit manual approval matching current dependency digests'],
    };
  }

  return {
    state: 'verified',
    changedDigests: [],
    reasons: [],
  };
}

export function createObservationCollector(): ObservationCollector {
  const entries: SimulationObservation[] = [];
  return {
    record(observation: SimulationObservation): void {
      entries.push({ ...observation });
    },
    list(): readonly SimulationObservation[] {
      return entries.map((entry) => ({ ...entry }));
    },
    forTest(testName: string): SimulationObservation[] {
      return entries.filter((entry) => entry.test === testName).map((entry) => ({ ...entry }));
    },
    clear(): void {
      entries.length = 0;
    },
  };
}

function resolveGitRevision(cwd: string): string {
  try {
    const out = execFileSync('git', ['--no-optional-locks', 'rev-parse', '--short=12', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (/^[0-9a-f]{7,40}$/.test(out)) return out;
  } catch {
    // Fallback when running outside a git repository
  }
  return '0000000';
}

function mapVitestStatus(status: string): VerificationResult {
  if (status === 'passed') return 'passed';
  if (status === 'failed') return 'failed';
  if (status === 'skipped' || status === 'pending' || status === 'todo' || status === 'disabled')
    return 'skipped';
  return 'inconclusive';
}

function freezeRecord(record: ClaimEvidenceRecord): ClaimEvidenceRecord {
  Object.freeze(record.verification);
  Object.freeze(record.dependencies);
  Object.freeze(record.provenance);
  if (record.manual_approval) Object.freeze(record.manual_approval);
  if (record.inputs) {
    if (record.inputs.observations) {
      for (const obs of record.inputs.observations) {
        Object.freeze(obs);
      }
      Object.freeze(record.inputs.observations);
    }
    Object.freeze(record.inputs);
  }
  return Object.freeze(record);
}

export function adaptVitestJsonReport(
  report: VitestJsonReport,
  opts: AdaptVitestReportOptions = {},
): ClaimEvidenceRecord[] {
  const cwd = opts.cwd ?? process.cwd();
  const revision = opts.revision ?? resolveGitRevision(cwd);
  const recordedAt = opts.recordedAt ?? new Date().toISOString();
  const runner = opts.runner ?? 'vitest';
  const run = opts.run ?? process.env.GITHUB_RUN_ID ?? 'local';
  const observations = opts.observations ?? [];

  const records: ClaimEvidenceRecord[] = [];

  for (const suite of report.testResults ?? []) {
    const relFile = normalizeRelativePath(suite.name, cwd);
    const dependencies =
      opts.dependencies ??
      computeDependencyDigests({
        implementationFiles: opts.implementationFiles,
        testFiles: [relFile],
        specificationFiles: opts.specificationFiles,
        semanticGraphFile: opts.semanticGraphFile,
        toolchainFiles: opts.toolchainFiles,
        cwd,
      });

    for (const assertion of suite.assertionResults ?? []) {
      const fullName =
        assertion.fullName?.trim() ||
        [...(assertion.ancestorTitles ?? []), assertion.title]
          .filter((part) => part.trim().length > 0)
          .join(' > ');
      const scenario = assertion.title.trim() || fullName;
      const idHash = createHash('sha256')
        .update(`${relFile}\0${fullName}\0${revision}`)
        .digest('hex')
        .slice(0, 12);

      const matchedObservations = observations
        .filter((obs) => obs.test === assertion.title || obs.test === fullName)
        .map((obs) => ({ ...obs }));

      const inputs: ClaimInputs | undefined =
        opts.seed !== undefined || opts.steps !== undefined || matchedObservations.length > 0
          ? {
              ...(opts.seed !== undefined ? { seed: opts.seed } : {}),
              ...(opts.steps !== undefined ? { steps: opts.steps } : {}),
              ...(matchedObservations.length > 0 ? { observations: matchedObservations } : {}),
            }
          : undefined;

      const record: ClaimEvidenceRecord = {
        schema_version: '1.0.0',
        id: `claim-${idHash}`,
        claim: fullName,
        scenario,
        ...(opts.bead ? { bead: opts.bead } : {}),
        revision,
        recorded_at: recordedAt,
        verification: {
          kind: 'vitest',
          file: relFile,
          test: fullName,
          result: mapVitestStatus(assertion.status),
        },
        ...(inputs ? { inputs } : {}),
        dependencies: { ...dependencies },
        provenance: {
          runner,
          run,
        },
      };

      records.push(freezeRecord(validateClaimEvidence(record)));
    }
  }

  return records;
}

function parseCliArgs(argv: readonly string[]): {
  fromVitest?: string;
  out?: string;
  validate?: string;
  bead?: string;
  revision?: string;
  runner?: string;
  run?: string;
  observations?: string;
  semanticGraph?: string;
  impl: string[];
  spec: string[];
  toolchain: string[];
} {
  const parsed = {
    fromVitest: undefined as string | undefined,
    out: undefined as string | undefined,
    validate: undefined as string | undefined,
    bead: undefined as string | undefined,
    revision: undefined as string | undefined,
    runner: undefined as string | undefined,
    run: undefined as string | undefined,
    observations: undefined as string | undefined,
    semanticGraph: undefined as string | undefined,
    impl: [] as string[],
    spec: [] as string[],
    toolchain: [] as string[],
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--from-vitest' && next) {
      parsed.fromVitest = next;
      i++;
    } else if (arg === '--out' && next) {
      parsed.out = next;
      i++;
    } else if (arg === '--validate' && next) {
      parsed.validate = next;
      i++;
    } else if (arg === '--bead' && next) {
      parsed.bead = next;
      i++;
    } else if (arg === '--revision' && next) {
      parsed.revision = next;
      i++;
    } else if (arg === '--runner' && next) {
      parsed.runner = next;
      i++;
    } else if (arg === '--run' && next) {
      parsed.run = next;
      i++;
    } else if (arg === '--observations' && next) {
      parsed.observations = next;
      i++;
    } else if (arg === '--semantic-graph' && next) {
      parsed.semanticGraph = next;
      i++;
    } else if (arg === '--impl' && next) {
      parsed.impl.push(next);
      i++;
    } else if (arg === '--spec' && next) {
      parsed.spec.push(next);
      i++;
    } else if (arg === '--toolchain' && next) {
      parsed.toolchain.push(next);
      i++;
    }
  }

  return parsed;
}

export function runCli(argv: readonly string[], cwd = process.cwd()): number {
  const args = parseCliArgs(argv);

  if (args.validate) {
    const targetPath = path.resolve(cwd, args.validate);
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as unknown;
    const records = validateClaimEvidenceManifest(raw);
    console.log(
      `Valid claim evidence manifest (${records.length} record${records.length === 1 ? '' : 's'}): ${targetPath}`,
    );
    return 0;
  }

  if (args.fromVitest) {
    const reportPath = path.resolve(cwd, args.fromVitest);
    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8')) as VitestJsonReport;
    const observations = args.observations
      ? (JSON.parse(fs.readFileSync(path.resolve(cwd, args.observations), 'utf8')) as SimulationObservation[])
      : undefined;

    const revision = args.revision ?? resolveGitRevision(cwd);
    const generatedAt = new Date().toISOString();
    const records = adaptVitestJsonReport(report, {
      cwd,
      revision,
      recordedAt: generatedAt,
      bead: args.bead,
      runner: args.runner,
      run: args.run,
      implementationFiles: args.impl,
      specificationFiles: args.spec,
      semanticGraphFile: args.semanticGraph,
      toolchainFiles: args.toolchain,
      observations,
    });

    const manifest: ClaimEvidenceManifest = {
      schema_version: '1.0.0',
      generated_at: generatedAt,
      revision,
      records,
    };

    const outputJson = `${JSON.stringify(manifest, null, 2)}\n`;
    if (args.out) {
      const outPath = path.resolve(cwd, args.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, outputJson, 'utf8');
      console.log(
        `Wrote ${records.length} claim evidence record${records.length === 1 ? '' : 's'} to ${outPath}`,
      );
    } else {
      process.stdout.write(outputJson);
    }
    return 0;
  }

  console.error(
    'Usage:\n' +
      '  node scripts/evidence-collect.ts --from-vitest <json-path> [--out <manifest-path>]\n' +
      '  node scripts/evidence-collect.ts --validate <manifest-path>',
  );
  return 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}
