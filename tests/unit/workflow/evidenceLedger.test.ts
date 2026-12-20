import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  adaptVitestJsonReport,
  CLAIM_VALIDITY_STATES,
  type ClaimEvidenceRecord,
  computeDependencyDigests,
  createObservationCollector,
  DEPENDENCY_BUCKETS,
  deriveClaimState,
  runCli,
  type VitestJsonReport,
  validateClaimEvidence,
  validateClaimEvidenceManifest,
} from '../../../scripts/evidence-collect.ts';

const tmpDirs: string[] = [];

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-evledger-'));
  tmpDirs.push(dir);
  return dir;
}

function writeFile(root: string, rel: string, content: string): void {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function createSampleRepo(): {
  dir: string;
  implementationFiles: string[];
  testFiles: string[];
  specificationFiles: string[];
  semanticGraphFile: string;
  toolchainFiles: string[];
} {
  const dir = makeFixture();
  writeFile(dir, 'src/sim/combat.ts', 'export const DAMAGE = 10;\n');
  writeFile(dir, 'tests/unit/combat.test.ts', 'expect(10).toBe(10);\n');
  writeFile(dir, 'openspec/specs/combat/spec.md', '#### Scenario: Hit deals damage\n');
  writeFile(dir, 'engineering/semantic-graph.json', '{"edges":[]}\n');
  writeFile(dir, 'tsconfig.json', '{"compilerOptions":{"strict":true}}\n');
  return {
    dir,
    implementationFiles: ['src/sim/combat.ts'],
    testFiles: ['tests/unit/combat.test.ts'],
    specificationFiles: ['openspec/specs/combat/spec.md'],
    semanticGraphFile: 'engineering/semantic-graph.json',
    toolchainFiles: ['tsconfig.json'],
  };
}

function makeRecord(
  digests: ReturnType<typeof computeDependencyDigests>,
  overrides: Partial<ClaimEvidenceRecord> = {},
): ClaimEvidenceRecord {
  return validateClaimEvidence({
    schema_version: '1.0.0',
    id: 'claim-abc123def456',
    claim: 'combat > Hit deals damage',
    scenario: 'Hit deals damage',
    bead: 'Collex-9xas.2',
    revision: '089070d',
    recorded_at: '2026-12-20T21:30:00Z',
    verification: {
      kind: 'vitest',
      file: 'tests/unit/combat.test.ts',
      test: 'combat > Hit deals damage',
      result: 'passed',
    },
    dependencies: digests,
    provenance: {
      runner: 'vitest',
      run: 'local-42',
    },
    ...overrides,
  });
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('verification evidence ledger (scripts/evidence-collect.ts)', () => {
  it('validates schema-compliant claim evidence records and rejects malformed records', () => {
    const repo = createSampleRepo();
    const digests = computeDependencyDigests({ ...repo, cwd: repo.dir });
    const record = makeRecord(digests, {
      inputs: {
        seed: 7,
        steps: 60,
        observations: [
          {
            test: 'Hit deals damage',
            seed: 7,
            step: 12,
            event: 'damage_applied',
            reason: 'melee_hit',
            before: { hp: 100 },
            after: { hp: 90 },
          },
        ],
      },
      manual_approval: {
        approver: 'owner',
        approved_at: '2026-12-20T21:35:00Z',
        note: 'Verified feel in playtest',
      },
    });

    expect(record.schema_version).toBe('1.0.0');
    for (const bucket of DEPENDENCY_BUCKETS) {
      expect(record.dependencies[bucket]).toMatch(/^[0-9a-f]{64}$/);
    }

    // Reject non-SHA-256 digest
    expect(() =>
      validateClaimEvidence({
        ...record,
        dependencies: { ...digests, implementation: 'not-a-sha256' },
      }),
    ).toThrow();

    // Reject missing required provenance
    expect(() =>
      validateClaimEvidence({
        schema_version: '1.0.0',
        id: 'claim-1',
        claim: 'c',
        scenario: 's',
        revision: '089070d',
        recorded_at: '2026-12-20T21:30:00Z',
        verification: { kind: 'vitest', file: 'a.ts', test: 't', result: 'passed' },
        dependencies: digests,
      }),
    ).toThrow();
  });

  it('computes deterministic, order-independent 5-part SHA-256 dependency digests', () => {
    const repo = createSampleRepo();
    writeFile(repo.dir, 'src/sim/health.ts', 'export const MAX_HP = 100;\n');

    const digestsA = computeDependencyDigests({
      implementationFiles: ['src/sim/combat.ts', 'src/sim/health.ts'],
      testFiles: repo.testFiles,
      specificationFiles: repo.specificationFiles,
      semanticGraphFile: repo.semanticGraphFile,
      toolchainFiles: repo.toolchainFiles,
      cwd: repo.dir,
    });
    const digestsB = computeDependencyDigests({
      implementationFiles: ['src/sim/health.ts', 'src/sim/combat.ts'],
      testFiles: repo.testFiles,
      specificationFiles: repo.specificationFiles,
      semanticGraphFile: repo.semanticGraphFile,
      toolchainFiles: repo.toolchainFiles,
      cwd: repo.dir,
    });

    expect(digestsA).toEqual(digestsB);
    for (const bucket of DEPENDENCY_BUCKETS) {
      expect(digestsA[bucket]).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('transitions verified evidence to stale when a single implementation or specification digest changes while leaving the historical record immutable', () => {
    const repo = createSampleRepo();
    const initialDigests = computeDependencyDigests({ ...repo, cwd: repo.dir });
    const historicalRecord = Object.freeze(makeRecord(initialDigests));
    const snapshotBefore = JSON.stringify(historicalRecord);

    // Initially verified
    const initialState = deriveClaimState(historicalRecord, initialDigests);
    expect(initialState.state).toBe('verified');
    expect(initialState.changedDigests).toEqual([]);

    // Modify implementation file only
    writeFile(repo.dir, 'src/sim/combat.ts', 'export const DAMAGE = 25;\n');
    const afterImplEdit = computeDependencyDigests({ ...repo, cwd: repo.dir });
    const staleImpl = deriveClaimState(historicalRecord, afterImplEdit);
    expect(staleImpl.state).toBe('stale');
    expect(staleImpl.changedDigests).toEqual(['implementation']);
    expect(staleImpl.reasons[0]).toContain('implementation');
    expect(JSON.stringify(historicalRecord)).toBe(snapshotBefore);

    // Restore implementation and modify specification file only
    writeFile(repo.dir, 'src/sim/combat.ts', 'export const DAMAGE = 10;\n');
    writeFile(repo.dir, 'openspec/specs/combat/spec.md', '#### Scenario: Hit deals critical damage\n');
    const afterSpecEdit = computeDependencyDigests({ ...repo, cwd: repo.dir });
    const staleSpec = deriveClaimState(historicalRecord, afterSpecEdit);
    expect(staleSpec.state).toBe('stale');
    expect(staleSpec.changedDigests).toEqual(['specification']);
    expect(staleSpec.reasons[0]).toContain('specification');
    expect(JSON.stringify(historicalRecord)).toBe(snapshotBefore);
  });

  it('derives all 7 validity states deterministically', () => {
    const repo = createSampleRepo();
    const digests = computeDependencyDigests({ ...repo, cwd: repo.dir });
    const observedStates = new Set<string>();

    // 1. verified
    const verifiedRes = deriveClaimState(makeRecord(digests), digests);
    expect(verifiedRes.state).toBe('verified');
    observedStates.add(verifiedRes.state);

    // 2. missing
    const missingRes = deriveClaimState(null, digests);
    expect(missingRes.state).toBe('missing');
    observedStates.add(missingRes.state);

    // 3. stale
    const driftedDigests = { ...digests, toolchain: 'f'.repeat(64) };
    const staleRes = deriveClaimState(makeRecord(digests), driftedDigests);
    expect(staleRes.state).toBe('stale');
    expect(staleRes.changedDigests).toEqual(['toolchain']);
    observedStates.add(staleRes.state);

    // 4. failed
    const failedRecord = makeRecord(digests, {
      verification: {
        kind: 'vitest',
        file: 'tests/unit/combat.test.ts',
        test: 'combat > Hit deals damage',
        result: 'failed',
      },
    });
    const failedRes = deriveClaimState(failedRecord, digests);
    expect(failedRes.state).toBe('failed');
    observedStates.add(failedRes.state);

    // 5. inconclusive (covers both inconclusive and skipped)
    const inconclusiveRecord = makeRecord(digests, {
      verification: {
        kind: 'vitest',
        file: 'tests/unit/combat.test.ts',
        test: 'combat > Hit deals damage',
        result: 'inconclusive',
      },
    });
    const inconclusiveRes = deriveClaimState(inconclusiveRecord, digests);
    expect(inconclusiveRes.state).toBe('inconclusive');
    observedStates.add(inconclusiveRes.state);

    const skippedRecord = makeRecord(digests, {
      verification: {
        kind: 'vitest',
        file: 'tests/unit/combat.test.ts',
        test: 'combat > Hit deals damage',
        result: 'skipped',
      },
    });
    expect(deriveClaimState(skippedRecord, digests).state).toBe('inconclusive');

    // 6. manual_required (without approval -> manual_required; with approval -> verified; with approval + drift -> stale)
    const manualMissingRes = deriveClaimState(makeRecord(digests), digests, { manualRequired: true });
    expect(manualMissingRes.state).toBe('manual_required');
    observedStates.add(manualMissingRes.state);

    const approvedRecord = makeRecord(digests, {
      manual_approval: {
        approver: 'daniel',
        approved_at: '2026-12-20T21:40:00Z',
        note: 'Approved after visual review',
      },
    });
    expect(deriveClaimState(approvedRecord, digests, { manualRequired: true }).state).toBe('verified');
    expect(deriveClaimState(approvedRecord, driftedDigests, { manualRequired: true }).state).toBe('stale');

    // 7. superseded (via record field or override option)
    const supersededRecord = makeRecord(digests, { superseded_by: 'claim-new-spec-v2' });
    const supersededRes = deriveClaimState(supersededRecord, digests);
    expect(supersededRes.state).toBe('superseded');
    observedStates.add(supersededRes.state);

    expect(deriveClaimState(makeRecord(digests), digests, { supersededBy: 'claim-override' }).state).toBe(
      'superseded',
    );

    expect([...observedStates].sort()).toEqual([...CLAIM_VALIDITY_STATES].sort());
  });

  it('adapts Vitest JSON reports and test-only simulation observations into schema-valid immutable records', () => {
    const repo = createSampleRepo();
    const collector = createObservationCollector();
    collector.record({
      test: 'applies friction impulse on hit',
      seed: 7,
      step: 15,
      event: 'friction_impulse',
      reason: 'knockback',
      before: { vx: 0 },
      after: { vx: 4.5 },
    });

    const report: VitestJsonReport = {
      success: false,
      testResults: [
        {
          name: path.join(repo.dir, 'tests/unit/combat.test.ts'),
          status: 'failed',
          assertionResults: [
            {
              ancestorTitles: ['combat'],
              fullName: 'combat > applies friction impulse on hit',
              title: 'applies friction impulse on hit',
              status: 'passed',
            },
            {
              ancestorTitles: ['combat'],
              fullName: 'combat > rejects negative damage',
              title: 'rejects negative damage',
              status: 'failed',
            },
            {
              ancestorTitles: ['combat'],
              fullName: 'combat > deferred boss phase',
              title: 'deferred boss phase',
              status: 'skipped',
            },
          ],
        },
      ],
    };

    const records = adaptVitestJsonReport(report, {
      cwd: repo.dir,
      revision: '089070d',
      recordedAt: '2026-12-20T21:45:00Z',
      bead: 'Collex-9xas.3',
      implementationFiles: repo.implementationFiles,
      specificationFiles: repo.specificationFiles,
      semanticGraphFile: repo.semanticGraphFile,
      toolchainFiles: repo.toolchainFiles,
      observations: collector.list(),
      seed: 7,
      steps: 60,
    });

    expect(records).toHaveLength(3);
    const [first, second, third] = records;
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(third).toBeDefined();
    if (!first || !second || !third) throw new Error('Expected 3 adapted records');

    expect(first.verification.result).toBe('passed');
    expect(first.verification.file).toBe('tests/unit/combat.test.ts');
    expect(first.inputs?.observations).toHaveLength(1);
    expect(first.inputs?.observations?.[0]?.event).toBe('friction_impulse');
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.dependencies)).toBe(true);

    expect(second.verification.result).toBe('failed');
    expect(third.verification.result).toBe('skipped');

    for (const rec of records) {
      expect(() => validateClaimEvidence(rec)).not.toThrow();
      for (const bucket of DEPENDENCY_BUCKETS) {
        expect(rec.dependencies[bucket]).toMatch(/^[0-9a-f]{64}$/);
      }
    }
  });

  it('supports CLI --from-vitest --out and --validate round-trip', () => {
    const repo = createSampleRepo();
    const vitestJsonPath = path.join(repo.dir, 'vitest-report.json');
    const manifestPath = path.join(repo.dir, 'out/evidence-manifest.json');

    const report: VitestJsonReport = {
      success: true,
      testResults: [
        {
          name: path.join(repo.dir, 'tests/unit/combat.test.ts'),
          assertionResults: [
            {
              ancestorTitles: ['combat'],
              fullName: 'combat > deals damage',
              title: 'deals damage',
              status: 'passed',
            },
          ],
        },
      ],
    };
    fs.writeFileSync(vitestJsonPath, JSON.stringify(report), 'utf8');

    const collectCode = runCli(
      [
        '--from-vitest',
        vitestJsonPath,
        '--out',
        manifestPath,
        '--revision',
        '1234567',
        '--impl',
        'src/sim/combat.ts',
        '--spec',
        'openspec/specs/combat/spec.md',
        '--semantic-graph',
        'engineering/semantic-graph.json',
        '--toolchain',
        'tsconfig.json',
      ],
      repo.dir,
    );
    expect(collectCode).toBe(0);
    expect(fs.existsSync(manifestPath)).toBe(true);

    const parsedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as unknown;
    const validatedRecords = validateClaimEvidenceManifest(parsedManifest);
    expect(validatedRecords).toHaveLength(1);
    expect(validatedRecords[0]?.verification.result).toBe('passed');

    const validateCode = runCli(['--validate', manifestPath], repo.dir);
    expect(validateCode).toBe(0);
  });
});
