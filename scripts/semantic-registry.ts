#!/usr/bin/env node
/**
 * Semantic Dependency Registry Validator & Hybrid Graph Builder (`scripts/semantic-registry.ts`).
 *
 * Loads versioned domain concepts and typed 10-verb relationships from `engineering/semantics/`,
 * validates schemas, uniqueness, source files/symbols, and concept references, merges authored
 * domain edges with automated static candidates from `scripts/semantic-deps.ts`, and emits a
 * deterministic `engineering/semantics/generated/graph.json` (`--write`). That file is ignored by git: every
 * reader builds the graph itself, so sessions do not collide on it and it cannot go stale.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { type DomainCandidateEdge, extractDomainCandidates } from './semantic-deps.ts';

export type RelationshipVerb =
  | 'reads'
  | 'writes'
  | 'emits'
  | 'handles'
  | 'influences'
  | 'constrains'
  | 'enables'
  | 'persists'
  | 'restores'
  | 'verifies';

export type Provenance = 'extracted' | 'declared' | 'observed' | 'suggested' | 'accepted';

export type ConceptKind = 'mechanic' | 'state' | 'tuning_constant' | 'invariant' | 'event' | 'system';

export interface ConceptImplementation {
  file: string;
  symbol: string;
  line_hint?: number;
}

export interface SemanticConcept {
  id: string;
  domain: string;
  kind: ConceptKind;
  title: string;
  description: string;
  implementation: ConceptImplementation;
  provenance: Provenance;
  invariant?: string;
  tags?: string[];
}

export interface SemanticRelationship {
  id: string;
  from: string;
  to: string;
  verb: RelationshipVerb;
  provenance: Provenance;
  description: string;
  evidence?: string[];
}

export interface RegistryValidationIssue {
  code:
    | 'SCHEMA_ERROR'
    | 'DUPLICATE_CONCEPT_ID'
    | 'DUPLICATE_RELATIONSHIP_ID'
    | 'MISSING_FILE'
    | 'MISSING_SYMBOL'
    | 'DANGLING_CONCEPT_REF';
  file: string;
  message: string;
}

export interface RegistryValidationResult {
  valid: boolean;
  issues: RegistryValidationIssue[];
  concepts: SemanticConcept[];
  relationships: SemanticRelationship[];
}

export interface SemanticGraph {
  schema_version: '1.0.0';
  summary: {
    concept_count: number;
    relationship_count: number;
    extracted_candidate_count: number;
    domains: string[];
  };
  concepts: SemanticConcept[];
  relationships: SemanticRelationship[];
  extracted_candidates: DomainCandidateEdge[];
}

export interface TraversalHop {
  depth: number;
  from: string;
  to: string;
  verb: RelationshipVerb;
  provenance: Provenance;
  relationship_id: string;
  description: string;
}

export interface TraversalResult {
  query: string;
  start_concept_id: string;
  start_symbol: string;
  reachable_concept_ids: string[];
  hops: TraversalHop[];
  matching_extracted_candidates: DomainCandidateEdge[];
}

interface ConceptFileShape {
  schema_version: '1.0.0';
  domain: string;
  concepts: SemanticConcept[];
}

interface RelationshipFileShape {
  schema_version: '1.0.0';
  domain: string;
  relationships: SemanticRelationship[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loadSchema(schemaPath: string) {
  const raw = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  return z.fromJSONSchema(raw);
}

function listJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.join(dir, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

function symbolExistsInText(text: string, symbol: string): boolean {
  if (text.includes(symbol)) return true;
  if (symbol.includes('.')) {
    const parts = symbol.split('.').filter(Boolean);
    if (parts.length >= 2) {
      return parts.every((part) => new RegExp(`\\b${escapeRegExp(part)}\\b`).test(text));
    }
  }
  return new RegExp(`\\b${escapeRegExp(symbol)}\\b`).test(text);
}

function toPosix(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function validateSemanticRegistry(cwd = process.cwd()): RegistryValidationResult {
  const semanticsDir = path.join(cwd, 'engineering', 'semantics');
  const conceptSchemaPath = path.join(semanticsDir, 'schemas', 'concept.schema.json');
  const relationshipSchemaPath = path.join(semanticsDir, 'schemas', 'relationship.schema.json');

  const issues: RegistryValidationIssue[] = [];
  const concepts: SemanticConcept[] = [];
  const relationships: SemanticRelationship[] = [];

  if (!fs.existsSync(conceptSchemaPath)) {
    issues.push({
      code: 'MISSING_FILE',
      file: toPosix(path.relative(cwd, conceptSchemaPath)),
      message: `Missing concept schema: ${conceptSchemaPath}`,
    });
  }
  if (!fs.existsSync(relationshipSchemaPath)) {
    issues.push({
      code: 'MISSING_FILE',
      file: toPosix(path.relative(cwd, relationshipSchemaPath)),
      message: `Missing relationship schema: ${relationshipSchemaPath}`,
    });
  }
  if (issues.length > 0) {
    return { valid: false, issues, concepts, relationships };
  }

  const conceptSchema = loadSchema(conceptSchemaPath);
  const relationshipSchema = loadSchema(relationshipSchemaPath);

  const seenConceptIds = new Map<string, string>();
  const fileCache = new Map<string, string>();

  for (const fullPath of listJsonFiles(path.join(semanticsDir, 'concepts'))) {
    const relFile = toPosix(path.relative(cwd, fullPath));
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      issues.push({
        code: 'SCHEMA_ERROR',
        file: relFile,
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const res = conceptSchema.safeParse(parsedJson);
    if (!res.success) {
      issues.push({
        code: 'SCHEMA_ERROR',
        file: relFile,
        message: res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      continue;
    }

    const doc = res.data as ConceptFileShape;
    for (const concept of doc.concepts) {
      const priorFile = seenConceptIds.get(concept.id);
      if (priorFile) {
        issues.push({
          code: 'DUPLICATE_CONCEPT_ID',
          file: relFile,
          message: `Duplicate concept ID '${concept.id}' (already declared in ${priorFile})`,
        });
        continue;
      }
      seenConceptIds.set(concept.id, relFile);

      const implAbs = path.join(cwd, concept.implementation.file);
      if (!fs.existsSync(implAbs)) {
        issues.push({
          code: 'MISSING_FILE',
          file: relFile,
          message: `Concept '${concept.id}' references missing file '${concept.implementation.file}'`,
        });
      } else {
        let sourceText = fileCache.get(implAbs);
        if (sourceText === undefined) {
          sourceText = fs.readFileSync(implAbs, 'utf8');
          fileCache.set(implAbs, sourceText);
        }
        if (!symbolExistsInText(sourceText, concept.implementation.symbol)) {
          issues.push({
            code: 'MISSING_SYMBOL',
            file: relFile,
            message: `Concept '${concept.id}' references symbol '${concept.implementation.symbol}' not found in '${concept.implementation.file}'`,
          });
        }
      }

      concepts.push(concept);
    }
  }

  const seenRelationshipIds = new Map<string, string>();
  for (const fullPath of listJsonFiles(path.join(semanticsDir, 'relationships'))) {
    const relFile = toPosix(path.relative(cwd, fullPath));
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      issues.push({
        code: 'SCHEMA_ERROR',
        file: relFile,
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const res = relationshipSchema.safeParse(parsedJson);
    if (!res.success) {
      issues.push({
        code: 'SCHEMA_ERROR',
        file: relFile,
        message: res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      continue;
    }

    const doc = res.data as RelationshipFileShape;
    for (const rel of doc.relationships) {
      const priorFile = seenRelationshipIds.get(rel.id);
      if (priorFile) {
        issues.push({
          code: 'DUPLICATE_RELATIONSHIP_ID',
          file: relFile,
          message: `Duplicate relationship ID '${rel.id}' (already declared in ${priorFile})`,
        });
        continue;
      }
      seenRelationshipIds.set(rel.id, relFile);

      if (!seenConceptIds.has(rel.from)) {
        issues.push({
          code: 'DANGLING_CONCEPT_REF',
          file: relFile,
          message: `Relationship '${rel.id}' references unknown source concept '${rel.from}'`,
        });
      }
      if (!seenConceptIds.has(rel.to)) {
        issues.push({
          code: 'DANGLING_CONCEPT_REF',
          file: relFile,
          message: `Relationship '${rel.id}' references unknown target concept '${rel.to}'`,
        });
      }

      relationships.push(rel);
    }
  }

  concepts.sort((a, b) => a.id.localeCompare(b.id));
  relationships.sort((a, b) => a.id.localeCompare(b.id));

  return {
    valid: issues.length === 0,
    issues,
    concepts,
    relationships,
  };
}

export function buildSemanticGraph(cwd = process.cwd()): SemanticGraph {
  const validation = validateSemanticRegistry(cwd);
  if (!validation.valid) {
    const details = validation.issues.map((i) => `  [${i.code}] ${i.file}: ${i.message}`).join('\n');
    throw new Error(
      `Semantic registry validation failed (${validation.issues.length} issue(s)):\n${details}`,
    );
  }

  const extractedCandidates = extractDomainCandidates(cwd);
  const domains = [...new Set(validation.concepts.map((c) => c.domain))].sort((a, b) => a.localeCompare(b));

  return {
    schema_version: '1.0.0',
    summary: {
      concept_count: validation.concepts.length,
      relationship_count: validation.relationships.length,
      extracted_candidate_count: extractedCandidates.length,
      domains,
    },
    concepts: validation.concepts,
    relationships: validation.relationships,
    extracted_candidates: extractedCandidates,
  };
}

export function traverseDownstream(graph: SemanticGraph, startConceptOrSymbol: string): TraversalResult {
  const startConcept =
    graph.concepts.find((c) => c.id === startConceptOrSymbol) ??
    graph.concepts.find((c) => c.implementation.symbol === startConceptOrSymbol);

  if (!startConcept) {
    throw new Error(`Unknown concept ID or symbol: '${startConceptOrSymbol}'`);
  }

  const adjacency = new Map<string, SemanticRelationship[]>();
  for (const rel of graph.relationships) {
    const list = adjacency.get(rel.from) ?? [];
    list.push(rel);
    adjacency.set(rel.from, list);
  }
  for (const list of adjacency.values()) {
    list.sort((a, b) => `${a.to}:${a.verb}:${a.id}`.localeCompare(`${b.to}:${b.verb}:${b.id}`));
  }

  const visited = new Set<string>([startConcept.id]);
  const reachable: string[] = [];
  const hops: TraversalHop[] = [];
  const queue: Array<{ id: string; depth: number }> = [{ id: startConcept.id, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;
    const outgoing = adjacency.get(current.id) ?? [];
    for (const rel of outgoing) {
      hops.push({
        depth: current.depth + 1,
        from: rel.from,
        to: rel.to,
        verb: rel.verb,
        provenance: rel.provenance,
        relationship_id: rel.id,
        description: rel.description,
      });
      if (!visited.has(rel.to)) {
        visited.add(rel.to);
        reachable.push(rel.to);
        queue.push({ id: rel.to, depth: current.depth + 1 });
      }
    }
  }

  const matchingExtracted = graph.extracted_candidates.filter(
    (edge) => edge.symbol === startConcept.implementation.symbol || edge.symbol === startConceptOrSymbol,
  );

  return {
    query: startConceptOrSymbol,
    start_concept_id: startConcept.id,
    start_symbol: startConcept.implementation.symbol,
    reachable_concept_ids: reachable,
    hops,
    matching_extracted_candidates: matchingExtracted,
  };
}

export function writeSemanticGraph(graph: SemanticGraph, cwd = process.cwd()): string {
  const outPath = path.join(cwd, 'engineering', 'semantics', 'generated', 'graph.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(graph, null, 2)}\n`, 'utf8');
  return outPath;
}

function main(): void {
  const args = process.argv.slice(2);
  const shouldWrite = args.includes('--write');
  const asJson = args.includes('--json');
  const traceIdx = args.indexOf('--trace');
  const traceTarget = traceIdx !== -1 ? args[traceIdx + 1] : undefined;

  const graph = buildSemanticGraph(process.cwd());

  if (shouldWrite) {
    const outPath = writeSemanticGraph(graph, process.cwd());
    if (!asJson) {
      console.log(`Wrote deterministic semantic graph to ${toPosix(path.relative(process.cwd(), outPath))}`);
    }
  }

  if (traceTarget) {
    const traversal = traverseDownstream(graph, traceTarget);
    if (asJson) {
      console.log(JSON.stringify(traversal, null, 2));
      return;
    }
    console.log(
      `Downstream trace from ${traversal.start_concept_id} (${traversal.start_symbol}): ${traversal.reachable_concept_ids.length} reachable concept(s)`,
    );
    for (const hop of traversal.hops) {
      console.log(`  [d=${hop.depth}] ${hop.from} --(${hop.verb}, ${hop.provenance})--> ${hop.to}`);
    }
    return;
  }

  if (asJson) {
    console.log(JSON.stringify(graph.summary, null, 2));
    return;
  }

  console.log(
    `Semantic registry valid: ${graph.summary.concept_count} concepts, ${graph.summary.relationship_count} relationships, ${graph.summary.extracted_candidate_count} extracted candidates.`,
  );
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
