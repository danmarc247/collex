# Design: Semantic Dependency Tracking & Evidence Reconciliation

## Architecture Overview

```
Changed Files (git diff / --files)
   │
   ├──► dependency-cruiser (static imports)
   ├──► scripts/semantic-deps.ts (ECS traits, events, Ink knots, asset keys, HUD contracts)
   └──► Vitest recorded deps (observed runtime test loads)
          │
          ▼
   scripts/impact-plan.ts ──► OPA Rego v1 (dependencies.rego + verification.rego)
          │                         │
          │                         ▼
          │               VerificationPlan (required_checks + semantic reasons)
          ▼
   scripts/evidence-reconcile.ts ◄── engineering/evidence/<change>.json (EvidenceRecord)
          │
          ├──► Freshness & Upstream Invalidation Check (static + semantic graph)
          ├──► Beads metadata sync (integration_verified, acceptance_verified, evidence_head, evidence_stale)
          └──► OpenSpec tasks.md reconciliation (idempotent [x] / [ ] updates)
```

## 1. Semantic Dependency Extractor (`scripts/semantic-deps.ts`)

### Data Model
```ts
export type SemanticChannelKind =
  | 'ecs_trait'
  | 'event_channel'
  | 'ink_symbol'
  | 'asset_key'
  | 'hud_contract';

export interface SemanticEdge {
  channel_kind: SemanticChannelKind;
  symbol: string;
  producer: string; // repo-relative POSIX path
  consumer: string; // repo-relative POSIX path
  confidence: 'high' | 'medium';
}
```

### Extraction Rules (Deterministic, Zero External AST Deps)
- **ECS Traits (`ecs_trait`):**
  - Discover exported trait identifiers from `src/sim/traits*.ts` / `src/sim/**/traits.ts` (`export const Foo = trait(...)`).
  - Producer: file calling `.set(Trait,`, `.add(Trait,`, `world.spawn(..., Trait(` (excluding declaration file).
  - Consumer: file calling `.get(Trait)`, `.query(..., Trait`, `.has(Trait)`.
- **Event Channels (`event_channel`):**
  - Producer: `.emit('channel'` or `events.push({ kind: 'channel'`.
  - Consumer: `.on('channel'` or `case 'channel':` / `.kind === 'channel'`.
- **Ink Symbols (`ink_symbol`):**
  - Producer: `story/**/*.ink` files defining `=== knot_name ===` or `VAR var_name =`.
  - Consumer: `src/**/*.ts` referencing `'knot_name'` / `` `knot_name` `` or `var_name` in story/hub routers.
- **Asset Keys (`asset_key`):**
  - Producer: `public/assets/**/*` files or `assets-src/manifest.json`.
  - Consumer: `src/**/*.ts` referencing the asset path or filename (`assets/...` or `*.glb` / `*.webp`).
- **HUD Contracts (`hud_contract`):**
  - Producer: files in `src/game/` writing to `hudStore` / `contracts/` snapshot fields.
  - Consumer: files in `src/game/hud/` reading those contract fields.

### Graph Hygiene
- Self-edges (`producer === consumer`) are excluded.
- Edges are deduplicated by `(channel_kind, symbol, producer, consumer)` and sorted lexicographically for 100% deterministic output.
- Impact lookup: given `changedFiles`, return all `SemanticEdge`s where `producer` is in `changedFiles` (forward impact) OR `consumer` is in `changedFiles` (reverse awareness), and cap/bound noise by ignoring generic 1–2 char symbols.

## 2. OPA Rego v1 Policy Integration

- `engineering/schemas/impact-input.schema.json` adds optional `semantic_dependency_paths` array (each item: `channel_kind`, `symbol`, `producer`, `consumer`, `confidence`).
- `engineering/policies/dependencies.rego`:
  - `semantic_impacted_files contains edge.consumer` when `edge.producer in all_changed_files`.
  - `has_tooling_consumer(file)` also returns true if `file` is a producer or consumer in `semantic_dependency_paths` (so a markdown/Ink/asset file with semantic consumers is never misclassified as `verified_no_impact`).
- `engineering/policies/verification.rego`:
  - Adds semantic escalation rules:
    - If a `semantic_impacted_files` consumer is in `src/game/view/` or `src/game/hud/` → require `browser_tests`, `visual_check`, `typecheck`.
    - If a `semantic_impacted_files` consumer is in `src/sim/` → require `unit_tests`, `typecheck`.
    - If a `semantic_impacted_files` consumer is in `src/engine/story/` or `story/` → require `story_tests`.
  - Includes semantic impact summaries in `supporting_evidence` and `reasons`.

## 3. Structured Evidence Ledger & Reconciliation (`scripts/evidence-reconcile.ts`)

### Schema (`engineering/schemas/evidence-record.schema.json`)
Validated via `zod` (`z.fromJSONSchema`):
- `schema_version`: `"1.0.0"`
- `change`: OpenSpec change slug
- `git_head`: 7–40 hex SHA at the time evidence was recorded
- `recorded_at`: ISO-8601 timestamp
- `covered_files`: repo-relative paths owned/verified by this change
- `checks`: array of `{ check_id, status: 'passed' | 'failed' | 'skipped', command, duration_ms? }`
- `scenarios`: array of `{ scenario, verification_target, status: 'passed' | 'failed' | 'skipped' | 'pending', bead_id?, task_id? }`

### Staleness & Invalidation Algorithm
Given an `EvidenceRecord` and the current repository state (`changedSinceHead = git diff --name-only <evidence.git_head>..HEAD` + dirty working tree files):
1. If any required check has `status !== 'passed'`, evidence is **invalid** (`integration_verified = false`).
2. If any scenario has `status !== 'passed'`, acceptance is **incomplete** (`acceptance_verified = false`).
3. If `changedSinceHead` intersects:
   - `evidence.covered_files`, OR
   - any scenario's `verification_target`, OR
   - any static or semantic upstream producer of `evidence.covered_files` or `verification_target`,
   then evidence is marked **`stale = true`** with explicit `stale_reasons`, forcing `integration_verified = false` and `acceptance_verified = false` until re-verified!
4. `reconcileEvidence(change, opts)`:
   - Dry-run by default (`--dry-run`): computes exact per-task decisions (`tick`, `untick`, `unchanged`, `stale`, `missing_evidence`) without mutating files or Beads.
   - `--apply`: updates `openspec/changes/<change>/tasks.md` checkboxes deterministically (only ticking `[x]` when linked Beads are closed AND fresh passing evidence exists; unticking `[x] -> [ ]` on failed or stale evidence) and optionally syncs Beads metadata when `bd` is active.
