# Proposal: P2 — Semantic Impact Planning & Invariant Explanations

## Why

`scripts/impact-plan.ts` currently operates at file granularity (`--files`) and outputs required checks without explaining multi-hop causal paths, symbol-level impact, expected unaffected invariants, or concurrent work conflicts.

## What Changes

1. **Extended Impact Contract:** Add `semantic_impact` (`changedConcepts`, `affectedConcepts`, `causalPaths`, `expectedUnaffected`, `unresolvedRelationships`), `evidence_impact` (`invalidatedEvidence`, `missingEvidence`, `reusableEvidence`), and `work_impact` (`affectedBeads`, `conflictingClaims`, `blockedDeliverables`) to `engineering/schemas/impact-input.schema.json` and `verification-plan.schema.json`.
2. **Symbol-Level Explanation CLI:** Extend `npm run impact` with `--symbol <Symbol> [--proposed-value <val>] --explain` to print direct impact, indirect impact, causal paths, **expected unaffected behaviour**, required verification, unresolved items, and required human reviews.
3. **Dedicated `engineering/policies/semantic_impact.rego`:** Encode Rego v1 rules for probability formula changes (quantitative verification), persistent state changes (save compatibility), incomplete semantic graphs (safe broader fallback), and distinguishing direct formula edits from indirect input-frequency changes.
