# Tasks: P1 — Semantic Dependency Registry

- [x] 1.1 Create `engineering/semantics/schemas/concept.schema.json` and `relationship.schema.json` with 10-verb vocabulary and provenance enum
- [x] 1.2 Author Friction pilot concepts (`rating`, `combat`, `economy`) and relationships (`friction`) grounded in `tuning.ts`, `player.ts`, `rating.ts`, `combat.ts`, and `economy/index.ts` (depends: 1.1)
- [x] 1.3 Extend `scripts/semantic-deps.ts` to extract tuning constant consumers and save `persists`/`restores` candidates (depends: 1.1)
- [x] 1.4 Implement `scripts/semantic-registry.ts` to validate references/symbols, merge authored + extracted edges, and emit deterministic `engineering/semantics/generated/graph.json` (depends: 1.2, 1.3)
- [x] 1.5 Add unit tests in `tests/unit/workflow/semanticRegistry.test.ts` verifying the `RATING.stillSteps` multi-hop traversal and dangling-reference rejection (depends: 1.4)
