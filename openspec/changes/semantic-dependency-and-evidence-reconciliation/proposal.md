# Proposal: Semantic Dependency Tracking & Evidence Reconciliation

## Why

`dependency-aware-engineering` established static import analysis (`dependency-cruiser`), logical project affected analysis (Nx), observed test loads (Vitest), and OPA Rego v1 verification planning (`scripts/impact-plan.ts`). However, two structural blind spots remain in a data-driven ECS + EventBus + Ink + Asset-Manifest codebase:

1. **Implicit (Semantic) Dependencies:** Static imports miss data-flow coupling where Module A writes an ECS trait (`Position`, `Health`, `Run`), emits an event-bus channel, defines an Ink knot/variable (`=== greet_solis ===`), registers an asset key, or populates a HUD contract field, and Module B reads/consumes it without directly importing Module A. Editing a producer can break a consumer across layer boundaries (`src/sim/` → `src/game/hud/` or `story/` → `src/game/hud/`) without appearing in `static_dependency_paths`.
2. **Evidence Staleness & Reconciliation Gap:** `scripts/spec-beads-bridge.ts reconcile` relies on manual `integration_verified` / `acceptance_verified` flags on Beads, and `scripts/spec-trace-check.ts` checks `verification.md` text heuristically without linking to structured, commit-pinned test execution records or invalidating evidence when upstream static or semantic dependencies change.

## What Changes

1. **Deterministic Semantic Dependency Tracker (`scripts/semantic-deps.ts`):**
   - Extracts read/write and producer/consumer edges across five semantic channels:
     - `ecs_trait` — Koota trait writes (`.set(Trait, ...)`, `add(Trait, ...)`) → reads (`.get(Trait)`, `.query(..., Trait)`)
     - `event_channel` — Event bus / sim event emissions (`emit('...')`, `kind: '...'`) → listeners/handlers (`on('...')`, `case '...'`)
     - `ink_symbol` — Ink knot/stitch/variable definitions (`=== knot ===`, `VAR name =`) → TypeScript references (`'knot'`, `jumpTo('knot')`)
     - `asset_key` — `public/assets/**` files & manifest keys → string path references in `src/`
     - `hud_contract` — `src/game/contracts/` / HUD snapshot fields written by game sync → read by `src/game/hud/`
   - Computes deterministic impacted semantic consumers for any changed-file set (`npm run semantic:deps -- --files ... --json`).
2. **Impact Plan & OPA Rego v1 Integration:**
   - Extend `engineering/schemas/impact-input.schema.json` with optional `semantic_dependency_paths` (backward-compatible).
   - Wire `scripts/impact-plan.ts` to populate `semantic_dependency_paths` automatically.
   - Extend `engineering/policies/dependencies.rego` & `engineering/policies/verification.rego` (plus native `verification_test.rego` tests) so semantic consumers in `src/game/view/`, `src/game/hud/`, `story/`, or `src/sim/` automatically escalate required checks (`browser_tests`, `story_tests`, `unit_tests`, `visual_check`) and prevent false `verified_no_impact` classifications.
3. **Structured Evidence Ledger & Reconciliation Engine (`scripts/evidence-reconcile.ts`):**
   - Define `engineering/schemas/evidence-record.schema.json` for machine-verifiable change evidence (`change`, `git_head`, `recorded_at`, `checks`, `scenarios`, `covered_files`).
   - Implement staleness evaluation: an evidence record is **stale** if any file modified since `evidence.git_head` is either statically OR semantically upstream of the change's covered files or scenario verification targets.
   - Implement `scripts/evidence-reconcile.ts` (`npm run evidence:reconcile`) with `--dry-run` (default read-only preview), `--record` (capture fresh check/scenario evidence), and `--apply` (update Beads verification metadata & reconcile `openspec/changes/<change>/tasks.md` checkboxes via `spec-beads-bridge.ts`, unticking `[x] -> [ ]` whenever evidence fails or becomes stale).

## New Packages & Binaries

None. Pure Node.js + TypeScript + existing `zod` and project-local `opa`. Zero production runtime dependencies.

## Out of Scope

- Gameplay, rendering, or art changes.
- External databases, cloud services, or CI vendor lock-in.
- Replacing `dependency-cruiser`, Nx, Vitest, OpenSpec, or Beads.
