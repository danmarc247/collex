# Proposal: P3 — Immutable Verification Evidence Ledger & Fingerprints

## Why

`engineering/schemas/evidence-record.schema.json` currently records coarse check/scenario passes pinned only to `git_head`. It does not yet capture Vitest JSON test reports automatically, compute fine-grained 5-part dependency digests (`implementation`, `test`, `specification`, `semanticGraph`, `toolchain`), represent the full 7-state validity model, record test-only simulation observations (seed/step/before/after), or store explicit human review approvals.

## What Changes

1. **Immutable Per-Claim Evidence Schema (`engineering/schemas/claim-evidence.schema.json`):**
   - Captures `id`, `claim`, `scenario`, `bead`, `revision`, `verification` (`kind`, `file`, `test`, `result`), `inputs` (`seed`, `steps`), 5-part `dependencies` SHA-256 digests (`implementation`, `test`, `specification`, `semanticGraph`, `toolchain`), and `provenance` (`runner`, `run`).
   - Supports derived 7-state validity: `verified`, `missing`, `stale`, `failed`, `inconclusive`, `manual_required`, `superseded`.
2. **Vitest Report & Simulation Observation Adapter (`scripts/evidence-collect.ts` / `npm run evidence:collect` & `npm run evidence:validate`):**
   - Ingests Vitest JSON output and optional test-only simulation observation logs (zero RNG/state/order impact on production `src/sim/`).
   - Computes deterministic SHA-256 dependency digests and writes immutable versioned evidence manifests.
3. **Explicit Human Approval Records:** First-class signed/dated manual approval entries for claims marked `manual_required` (e.g., gameplay balance / visual feel).
