# Design: P2 — Semantic Impact Planning

## CLI Contract
```bash
npm run impact -- --symbol RATING.stillSteps --proposed-value 960 --explain
```
- Resolves `RATING.stillSteps` in `engineering/semantics/generated/graph.json`.
- Computes BFS/DFS causal paths for `directImpact` (depth 1) and `indirectImpact` (depth >= 2).
- Computes `expectedUnaffected` by listing sibling invariants/concepts in the same bounded contexts NOT reachable from the changed symbol (e.g., `rating.friction.maximum`, `economy.tier6-minimum-level`, `environment.camera-destruction`).
- Passes structured `semantic_impact`, `evidence_impact`, and `work_impact` into `engineering/policies/semantic_impact.rego` alongside existing `verification.rego`.
