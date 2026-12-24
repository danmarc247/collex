#!/usr/bin/env node
/**
 * Deterministic Semantic Dependency Extractor (`scripts/semantic-deps.ts`).
 *
 * Extracts implicit producer -> consumer dependencies that static `import`
 * analysis misses:
 *   1. `ecs_trait`     — Koota trait writes (.set/.add/spawn) -> reads (.get/.query/.has)
 *   2. `event_channel` — Event bus emissions (.emit / events.push) -> listeners (.on / case)
 *   3. `ink_symbol`    — Ink knot/VAR definitions (story/*.ink) -> TS string references
 *   4. `asset_key`     — public/assets/* files -> TS string path references
 *   5. `hud_contract`  — src/game/ writes to HUD contracts/store -> src/game/hud/ reads
 *   6. `tuning_constant` (domain candidate) — src/sim/tuning/ and tuning.ts constants -> consumers
 *   7. `persistence`     (domain candidate) — save/load `persists` and `restores` edges
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type SemanticChannelKind = 'ecs_trait' | 'event_channel' | 'ink_symbol' | 'asset_key' | 'hud_contract';

export type DomainCandidateChannelKind = SemanticChannelKind | 'tuning_constant' | 'persistence';

export type ExtractedCandidateVerb = 'reads' | 'writes' | 'emits' | 'handles' | 'persists' | 'restores';

export interface SemanticEdge {
  channel_kind: SemanticChannelKind;
  symbol: string;
  producer: string;
  consumer: string;
  confidence: 'high' | 'medium';
}

export interface DomainCandidateEdge {
  channel_kind: DomainCandidateChannelKind;
  symbol: string;
  producer: string;
  consumer: string;
  verb: ExtractedCandidateVerb;
  confidence: 'high' | 'medium';
  provenance: 'extracted';
}

export interface SemanticImpactReport {
  totalEdges: number;
  changedFiles: string[];
  impactedEdges: SemanticEdge[];
  impactedConsumers: string[];
  upstreamProducers: string[];
}

function toPosix(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '');
}

function walkFiles(rootDir: string, exts: Set<string>, cwd: string): string[] {
  if (!fs.existsSync(rootDir)) return [];
  const out: string[] = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    if (!dir) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (exts.has(path.extname(entry.name).toLowerCase())) {
        out.push(toPosix(path.relative(cwd, full)));
      }
    }
  }
  return out.sort();
}

function addToMap(map: Map<string, Set<string>>, key: string, value: string): void {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  set.add(value);
}

const TRAIT_DECL_RE = /export\s+const\s+([A-Z][A-Za-z0-9_]{2,})\s*=\s*trait\s*\(/g;
const EVENT_EMIT_RE =
  /(?:\.emit\(\s*['"]([a-zA-Z0-9_.:-]{3,})['"]|events\.push\(\s*\{[^}]*\bkind\s*:\s*['"]([a-zA-Z0-9_.:-]{3,})['"])/g;
const EVENT_LISTEN_RE =
  /(?:\.on\(\s*['"]([a-zA-Z0-9_.:-]{3,})['"]|(?:case\s+|kind\s*===\s*)['"]([a-zA-Z0-9_.:-]{3,})['"])/g;
const INK_KNOT_RE = /^\s*={2,}\s*([a-zA-Z_][a-zA-Z0-9_]{2,})\s*(?:\([^)]*\))?\s*=*\s*$/gm;
const INK_VAR_RE = /^\s*VAR\s+([a-zA-Z_][a-zA-Z0-9_]{2,})\s*=/gm;
const HUD_STORE_WRITE_RE = /\bhudStore\.setState\(\s*\{([^}]+)\}/g;
const HUD_STORE_KEY_RE = /\b([a-zA-Z_][a-zA-Z0-9_]{2,})\s*:/g;
const TUNING_EXPORT_RE = /export\s+const\s+([A-Z][A-Z0-9_]{2,})(?:\s*:\s*[^=]+)?\s*=\s*(\{)?/g;
const SAVE_PERSIST_FN_RE = /export\s+function\s+(toSave|serialize[A-Za-z0-9_]*)\b/g;
const SAVE_RESTORE_FN_RE =
  /export\s+function\s+(apply[A-Za-z0-9_]*Save|parseSave[A-Za-z0-9_]*|restore[A-Za-z0-9_]*)\b/g;

function extractEcsTraits(tsFiles: string[], contents: Map<string, string>): SemanticEdge[] {
  const knownTraits = new Set<string>();
  const traitDeclFiles = new Map<string, string>();
  for (const file of tsFiles) {
    if (!file.startsWith('src/sim/')) continue;
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(TRAIT_DECL_RE)) {
      if (m[1]) {
        knownTraits.add(m[1]);
        traitDeclFiles.set(m[1], file);
      }
    }
  }
  if (knownTraits.size === 0) return [];

  const producers = new Map<string, Set<string>>();
  const consumers = new Map<string, Set<string>>();
  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    for (const traitName of knownTraits) {
      if (!text.includes(traitName)) continue;
      if (traitDeclFiles.get(traitName) === file) continue;
      const writeRe = new RegExp(
        `(?:\\.(?:set|add)\\(\\s*${traitName}\\b|\\.spawn\\([^;]*\\b${traitName}\\s*\\()`,
      );
      const readRe = new RegExp(
        `(?:\\.(?:get|has)\\(\\s*${traitName}\\b|\\.query\\([^)]*\\b${traitName}\\b)`,
      );
      if (writeRe.test(text)) addToMap(producers, traitName, file);
      if (readRe.test(text)) addToMap(consumers, traitName, file);
    }
  }

  return buildEdges('ecs_trait', producers, consumers, 'high');
}

function extractEventChannels(tsFiles: string[], contents: Map<string, string>): SemanticEdge[] {
  const producers = new Map<string, Set<string>>();
  const consumers = new Map<string, Set<string>>();
  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(EVENT_EMIT_RE)) {
      const sym = m[1] ?? m[2];
      if (sym) addToMap(producers, sym, file);
    }
    for (const m of text.matchAll(EVENT_LISTEN_RE)) {
      const sym = m[1] ?? m[2];
      if (sym) addToMap(consumers, sym, file);
    }
  }
  return buildEdges('event_channel', producers, consumers, 'high');
}

function extractInkSymbols(
  inkFiles: string[],
  tsFiles: string[],
  contents: Map<string, string>,
): SemanticEdge[] {
  const producers = new Map<string, Set<string>>();
  for (const file of inkFiles) {
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(INK_KNOT_RE)) {
      if (m[1]) addToMap(producers, m[1], file);
    }
    for (const m of text.matchAll(INK_VAR_RE)) {
      if (m[1]) addToMap(producers, m[1], file);
    }
  }
  if (producers.size === 0) return [];

  const consumers = new Map<string, Set<string>>();
  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    for (const sym of producers.keys()) {
      if (text.includes(`'${sym}'`) || text.includes(`"${sym}"`) || text.includes(`\`${sym}\``)) {
        addToMap(consumers, sym, file);
      }
    }
  }
  return buildEdges('ink_symbol', producers, consumers, 'high');
}

function extractAssetKeys(
  assetFiles: string[],
  tsFiles: string[],
  contents: Map<string, string>,
): SemanticEdge[] {
  if (assetFiles.length === 0) return [];
  const producers = new Map<string, Set<string>>();
  const keyToRel = new Map<string, string>();
  for (const rel of assetFiles) {
    const publicKey = rel.startsWith('public/') ? rel.slice('public/'.length) : rel;
    addToMap(producers, publicKey, rel);
    keyToRel.set(publicKey, rel);
  }

  const consumers = new Map<string, Set<string>>();
  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    if (!text.includes('assets/')) continue;
    for (const publicKey of keyToRel.keys()) {
      if (text.includes(publicKey)) {
        addToMap(consumers, publicKey, file);
      }
    }
  }
  return buildEdges('asset_key', producers, consumers, 'high');
}

function extractHudContracts(tsFiles: string[], contents: Map<string, string>): SemanticEdge[] {
  const producers = new Map<string, Set<string>>();
  const keys = new Set<string>();
  for (const file of tsFiles) {
    if (!file.startsWith('src/game/') || file.startsWith('src/game/hud/')) continue;
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(HUD_STORE_WRITE_RE)) {
      const body = m[1] ?? '';
      for (const km of body.matchAll(HUD_STORE_KEY_RE)) {
        if (km[1]) {
          keys.add(km[1]);
          addToMap(producers, km[1], file);
        }
      }
    }
  }
  if (keys.size === 0) return [];

  const consumers = new Map<string, Set<string>>();
  for (const file of tsFiles) {
    if (!file.startsWith('src/game/hud/')) continue;
    const text = contents.get(file) ?? '';
    for (const key of keys) {
      if (new RegExp(`\\.${key}\\b`).test(text)) {
        addToMap(consumers, key, file);
      }
    }
  }
  return buildEdges('hud_contract', producers, consumers, 'medium');
}

function extractTuningConstantConsumers(
  tsFiles: string[],
  contents: Map<string, string>,
): DomainCandidateEdge[] {
  const tuningFiles = tsFiles.filter(
    (f) => f.startsWith('src/sim/tuning/') || (f.startsWith('src/sim/') && f.endsWith('/tuning.ts')),
  );
  if (tuningFiles.length === 0) return [];

  const objectExports = new Map<string, string>();
  const scalarExports = new Map<string, string>();

  for (const file of tuningFiles) {
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(TUNING_EXPORT_RE)) {
      const name = m[1];
      if (!name) continue;
      if (m[2] === '{') {
        objectExports.set(name, file);
      } else {
        scalarExports.set(name, file);
      }
    }
  }

  const out: DomainCandidateEdge[] = [];
  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    for (const [objName, producer] of objectExports) {
      if (file === producer || !text.includes(`${objName}.`)) continue;
      const memberRe = new RegExp(`\\b${objName}\\.([a-zA-Z_][a-zA-Z0-9_]*)\\b`, 'g');
      const seenMembers = new Set<string>();
      for (const m of text.matchAll(memberRe)) {
        const member = m[1];
        if (!member || seenMembers.has(member)) continue;
        seenMembers.add(member);
        out.push({
          channel_kind: 'tuning_constant',
          symbol: `${objName}.${member}`,
          producer,
          consumer: file,
          verb: 'reads',
          confidence: 'high',
          provenance: 'extracted',
        });
      }
    }
    for (const [scalarName, producer] of scalarExports) {
      if (file === producer || !text.includes(scalarName)) continue;
      if (new RegExp(`\\b${scalarName}\\b`).test(text)) {
        out.push({
          channel_kind: 'tuning_constant',
          symbol: scalarName,
          producer,
          consumer: file,
          verb: 'reads',
          confidence: 'high',
          provenance: 'extracted',
        });
      }
    }
  }
  return out;
}

function extractPersistenceEdges(tsFiles: string[], contents: Map<string, string>): DomainCandidateEdge[] {
  const traitDeclFiles = new Map<string, string>();
  for (const file of tsFiles) {
    if (!file.startsWith('src/sim/')) continue;
    const text = contents.get(file) ?? '';
    for (const m of text.matchAll(TRAIT_DECL_RE)) {
      if (m[1]) traitDeclFiles.set(m[1], file);
    }
  }

  const out: DomainCandidateEdge[] = [];
  const restoreExports = new Map<string, string>();

  for (const file of tsFiles) {
    const text = contents.get(file) ?? '';
    const hasPersistFn = [...text.matchAll(SAVE_PERSIST_FN_RE)].length > 0;
    if (hasPersistFn) {
      for (const [traitName, traitFile] of traitDeclFiles) {
        if (file === traitFile || !text.includes(traitName)) continue;
        if (new RegExp(`\\b(?:world|sim\\.world)\\.get\\(\\s*${traitName}\\b`).test(text)) {
          out.push({
            channel_kind: 'persistence',
            symbol: traitName,
            producer: file,
            consumer: traitFile,
            verb: 'persists',
            confidence: 'high',
            provenance: 'extracted',
          });
        }
      }
      // Capture explicitly persisted run fields (e.g. run.friction, run.compliance)
      const runTraitFile = traitDeclFiles.get('Run') ?? 'src/sim/world/traits.ts';
      if (file !== runTraitFile && /\brun\.friction\b/.test(text)) {
        out.push({
          channel_kind: 'persistence',
          symbol: 'Run.friction',
          producer: file,
          consumer: runTraitFile,
          verb: 'persists',
          confidence: 'high',
          provenance: 'extracted',
        });
      }
    }

    for (const m of text.matchAll(SAVE_RESTORE_FN_RE)) {
      const fnName = m[1];
      if (fnName) restoreExports.set(fnName, file);
    }
  }

  for (const [fnName, producer] of restoreExports) {
    const callRe = new RegExp(`\\b${fnName}\\s*\\(`);
    for (const file of tsFiles) {
      if (file === producer) continue;
      const text = contents.get(file) ?? '';
      if (text.includes(fnName) && callRe.test(text)) {
        out.push({
          channel_kind: 'persistence',
          symbol: fnName,
          producer,
          consumer: file,
          verb: 'restores',
          confidence: 'high',
          provenance: 'extracted',
        });
      }
    }
  }

  return out;
}

function defaultVerbForChannel(channelKind: SemanticChannelKind): ExtractedCandidateVerb {
  switch (channelKind) {
    case 'event_channel':
      return 'handles';
    default:
      return 'reads';
  }
}

function buildEdges(
  channelKind: SemanticChannelKind,
  producers: Map<string, Set<string>>,
  consumers: Map<string, Set<string>>,
  confidence: 'high' | 'medium',
): SemanticEdge[] {
  const out: SemanticEdge[] = [];
  for (const [symbol, prodSet] of producers) {
    const consSet = consumers.get(symbol);
    if (!consSet) continue;
    for (const producer of prodSet) {
      for (const consumer of consSet) {
        if (producer === consumer) continue;
        out.push({ channel_kind: channelKind, symbol, producer, consumer, confidence });
      }
    }
  }
  return out;
}

export function extractSemanticDependencies(cwd?: string): SemanticEdge[];
export function extractSemanticDependencies(
  cwd: string,
  options: { includeDomainCandidates: true },
): DomainCandidateEdge[];
export function extractSemanticDependencies(
  cwd = process.cwd(),
  options?: { includeDomainCandidates?: boolean },
): SemanticEdge[] | DomainCandidateEdge[] {
  const tsFiles = walkFiles(path.join(cwd, 'src'), new Set(['.ts', '.tsx']), cwd);
  const inkFiles = walkFiles(path.join(cwd, 'story'), new Set(['.ink']), cwd);
  const assetFiles = walkFiles(
    path.join(cwd, 'public', 'assets'),
    new Set(['.glb', '.webp', '.png', '.ogg', '.mp3', '.wav', '.json']),
    cwd,
  );

  const contents = new Map<string, string>();
  for (const rel of [...tsFiles, ...inkFiles]) {
    contents.set(rel, fs.readFileSync(path.join(cwd, rel), 'utf8'));
  }

  const baseEdges: SemanticEdge[] = [
    ...extractEcsTraits(tsFiles, contents),
    ...extractEventChannels(tsFiles, contents),
    ...extractInkSymbols(inkFiles, tsFiles, contents),
    ...extractAssetKeys(assetFiles, tsFiles, contents),
    ...extractHudContracts(tsFiles, contents),
  ];

  if (options?.includeDomainCandidates) {
    const candidates: DomainCandidateEdge[] = [
      ...baseEdges.map((edge) => ({
        ...edge,
        verb: defaultVerbForChannel(edge.channel_kind),
        provenance: 'extracted' as const,
      })),
      ...extractTuningConstantConsumers(tsFiles, contents),
      ...extractPersistenceEdges(tsFiles, contents),
    ];

    const dedup = new Map<string, DomainCandidateEdge>();
    for (const edge of candidates) {
      const key = `${edge.channel_kind}\0${edge.verb}\0${edge.symbol}\0${edge.producer}\0${edge.consumer}`;
      if (!dedup.has(key)) dedup.set(key, edge);
    }
    return [...dedup.values()].sort((a, b) =>
      `${a.channel_kind}:${a.verb}:${a.symbol}:${a.producer}:${a.consumer}`.localeCompare(
        `${b.channel_kind}:${b.verb}:${b.symbol}:${b.producer}:${b.consumer}`,
      ),
    );
  }

  const dedup = new Map<string, SemanticEdge>();
  for (const edge of baseEdges) {
    const key = `${edge.channel_kind}\0${edge.symbol}\0${edge.producer}\0${edge.consumer}`;
    if (!dedup.has(key)) dedup.set(key, edge);
  }
  return [...dedup.values()].sort((a, b) =>
    `${a.channel_kind}:${a.symbol}:${a.producer}:${a.consumer}`.localeCompare(
      `${b.channel_kind}:${b.symbol}:${b.producer}:${b.consumer}`,
    ),
  );
}

export function extractDomainCandidates(cwd = process.cwd()): DomainCandidateEdge[] {
  return extractSemanticDependencies(cwd, { includeDomainCandidates: true });
}

export function querySemanticImpact(
  edges: readonly SemanticEdge[],
  changedFiles: readonly string[],
): SemanticImpactReport {
  const normalized = [...new Set(changedFiles.map(toPosix))].sort();
  const changedSet = new Set(normalized);
  const impactedEdges: SemanticEdge[] = [];
  const impactedConsumers = new Set<string>();
  const upstreamProducers = new Set<string>();

  for (const edge of edges) {
    const isProd = changedSet.has(edge.producer);
    const isCons = changedSet.has(edge.consumer);
    if (isProd || isCons) {
      impactedEdges.push(edge);
      if (isProd) impactedConsumers.add(edge.consumer);
      if (isCons) upstreamProducers.add(edge.producer);
    }
  }

  return {
    totalEdges: edges.length,
    changedFiles: normalized,
    impactedEdges,
    impactedConsumers: [...impactedConsumers].sort(),
    upstreamProducers: [...upstreamProducers].sort(),
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const filesIdx = args.indexOf('--files');
  const rawFiles = filesIdx !== -1 ? args[filesIdx + 1] : undefined;
  const files = rawFiles
    ? rawFiles
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean)
    : [];

  const edges = extractSemanticDependencies(process.cwd());
  const report = querySemanticImpact(edges, files);

  if (asJson) {
    console.log(JSON.stringify(files.length > 0 ? report : { totalEdges: edges.length, edges }, null, 2));
    return;
  }

  console.log(`Semantic edges discovered: ${edges.length}`);
  if (files.length > 0) {
    console.log(`Impacted edges for ${files.length} file(s): ${report.impactedEdges.length}`);
    for (const e of report.impactedEdges.slice(0, 40)) {
      console.log(`  [${e.channel_kind}] ${e.symbol}: ${e.producer} -> ${e.consumer}`);
    }
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
