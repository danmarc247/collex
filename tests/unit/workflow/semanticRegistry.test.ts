import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { extractDomainCandidates, extractSemanticDependencies } from '../../../scripts/semantic-deps.ts';
import {
  buildSemanticGraph,
  traverseDownstream,
  validateSemanticRegistry,
} from '../../../scripts/semantic-registry.ts';

const REPO_ROOT = process.cwd();
const tmpDirs: string[] = [];

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-semreg-'));
  tmpDirs.push(dir);
  const schemaSrcDir = path.join(REPO_ROOT, 'engineering', 'semantics', 'schemas');
  const schemaDstDir = path.join(dir, 'engineering', 'semantics', 'schemas');
  fs.mkdirSync(schemaDstDir, { recursive: true });
  for (const name of ['concept.schema.json', 'relationship.schema.json']) {
    fs.copyFileSync(path.join(schemaSrcDir, name), path.join(schemaDstDir, name));
  }
  return dir;
}

function writeFile(root: string, rel: string, content: string): void {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('semantic dependency registry (scripts/semantic-registry.ts)', () => {
  it('traces RATING.stillSteps deterministically to player stillness, friction, elite promotion, and Tier 6 loot', () => {
    const first = buildSemanticGraph(REPO_ROOT);
    const second = buildSemanticGraph(REPO_ROOT);
    expect(first).toEqual(second);

    const trace = traverseDownstream(first, 'RATING.stillSteps');
    expect(trace.start_concept_id).toBe('rating.stillness-threshold');
    expect(trace.reachable_concept_ids).toEqual(
      expect.arrayContaining([
        'player.stillness',
        'rating.friction',
        'combat.elite-promotion',
        'combat.enemy-composition',
        'combat.loot-context',
        'economy.tier6-weight',
        'economy.reward-distribution',
      ]),
    );

    expect(trace.hops).toContainEqual(
      expect.objectContaining({
        from: 'rating.stillness-threshold',
        to: 'player.stillness',
        verb: 'influences',
        provenance: 'declared',
      }),
    );
    expect(trace.hops).toContainEqual(
      expect.objectContaining({
        from: 'player.stillness',
        to: 'rating.friction',
        verb: 'writes',
        provenance: 'declared',
      }),
    );
    expect(trace.hops).toContainEqual(
      expect.objectContaining({
        from: 'rating.friction',
        to: 'combat.elite-promotion',
        verb: 'influences',
        provenance: 'declared',
      }),
    );
    expect(trace.hops).toContainEqual(
      expect.objectContaining({
        from: 'rating.friction',
        to: 'economy.tier6-weight',
        verb: 'influences',
        provenance: 'declared',
      }),
    );
    expect(trace.matching_extracted_candidates).toContainEqual(
      expect.objectContaining({
        channel_kind: 'tuning_constant',
        symbol: 'RATING.stillSteps',
        producer: 'src/sim/tuning/progression.ts',
        consumer: 'src/sim/systems/player.ts',
        verb: 'reads',
        provenance: 'extracted',
      }),
    );
  });

  it('keeps the generated graph out of git, so that no two sessions edit the same generated file', () => {
    const graph = 'engineering/semantics/generated/graph.json';
    const git = (...args: string[]) => spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(git('ls-files', '--', graph).stdout.trim()).toBe('');
    expect(git('check-ignore', '--no-index', graph).status).toBe(0);
  });

  it('rejects missing files, missing symbols, duplicate IDs, and dangling concept references', () => {
    const root = makeFixture();
    writeFile(root, 'src/sim/sample.ts', 'export const REAL_SYMBOL = 42;\n');

    writeFile(
      root,
      'engineering/semantics/concepts/a.json',
      JSON.stringify(
        {
          schema_version: '1.0.0',
          domain: 'alpha',
          concepts: [
            {
              id: 'alpha.real',
              domain: 'alpha',
              kind: 'state',
              title: 'Real Concept',
              description: 'Valid concept.',
              implementation: { file: 'src/sim/sample.ts', symbol: 'REAL_SYMBOL' },
              provenance: 'declared',
            },
            {
              id: 'alpha.missing-file',
              domain: 'alpha',
              kind: 'state',
              title: 'Missing File',
              description: 'Points to a file that does not exist.',
              implementation: { file: 'src/sim/does-not-exist.ts', symbol: 'NOPE' },
              provenance: 'declared',
            },
            {
              id: 'alpha.missing-symbol',
              domain: 'alpha',
              kind: 'state',
              title: 'Missing Symbol',
              description: 'Points to a symbol that does not exist.',
              implementation: { file: 'src/sim/sample.ts', symbol: 'NON_EXISTENT_SYMBOL' },
              provenance: 'declared',
            },
          ],
        },
        null,
        2,
      ),
    );

    writeFile(
      root,
      'engineering/semantics/concepts/b.json',
      JSON.stringify(
        {
          schema_version: '1.0.0',
          domain: 'beta',
          concepts: [
            {
              id: 'alpha.real',
              domain: 'beta',
              kind: 'state',
              title: 'Duplicate ID',
              description: 'Duplicates alpha.real.',
              implementation: { file: 'src/sim/sample.ts', symbol: 'REAL_SYMBOL' },
              provenance: 'declared',
            },
          ],
        },
        null,
        2,
      ),
    );

    writeFile(
      root,
      'engineering/semantics/relationships/broken.json',
      JSON.stringify(
        {
          schema_version: '1.0.0',
          domain: 'alpha',
          relationships: [
            {
              id: 'alpha.dangling-edge',
              from: 'alpha.real',
              to: 'alpha.unknown-target',
              verb: 'influences',
              provenance: 'declared',
              description: 'Points to an unknown concept.',
            },
          ],
        },
        null,
        2,
      ),
    );

    const validation = validateSemanticRegistry(root);
    expect(validation.valid).toBe(false);
    const codes = validation.issues.map((i) => i.code);
    expect(codes).toContain('MISSING_FILE');
    expect(codes).toContain('MISSING_SYMBOL');
    expect(codes).toContain('DUPLICATE_CONCEPT_ID');
    expect(codes).toContain('DANGLING_CONCEPT_REF');

    expect(() => buildSemanticGraph(root)).toThrow(/Semantic registry validation failed/);
  });

  it('extracts tuning constant consumers and persistence edges deterministically without breaking base channels', () => {
    const baseEdges = extractSemanticDependencies(REPO_ROOT);
    const allowedBaseChannels = new Set([
      'ecs_trait',
      'event_channel',
      'ink_symbol',
      'asset_key',
      'hud_contract',
    ]);
    expect(baseEdges.every((e) => allowedBaseChannels.has(e.channel_kind))).toBe(true);

    const candidatesA = extractSemanticDependencies(REPO_ROOT, { includeDomainCandidates: true });
    const candidatesB = extractDomainCandidates(REPO_ROOT);
    expect(candidatesA).toEqual(candidatesB);

    expect(candidatesA).toContainEqual({
      channel_kind: 'tuning_constant',
      symbol: 'RATING.stillSteps',
      producer: 'src/sim/tuning/progression.ts',
      consumer: 'src/sim/systems/player.ts',
      verb: 'reads',
      confidence: 'high',
      provenance: 'extracted',
    });

    expect(candidatesA).toContainEqual(
      expect.objectContaining({
        channel_kind: 'persistence',
        symbol: 'Run.friction',
        producer: 'src/sim/save/write.ts',
        verb: 'persists',
        provenance: 'extracted',
      }),
    );

    expect(candidatesA).toContainEqual(
      expect.objectContaining({
        channel_kind: 'persistence',
        verb: 'restores',
        producer: 'src/sim/save/parse.ts',
        provenance: 'extracted',
      }),
    );
  });
});
