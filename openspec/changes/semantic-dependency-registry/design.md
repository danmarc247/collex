# Design: P1 — Semantic Dependency Registry

## Directory Layout
```text
engineering/semantics/
  concepts/
    rating.json
    combat.json
    economy.json
  relationships/
    friction.json
  schemas/
    concept.schema.json
    relationship.schema.json
  generated/
    graph.json
```

*(JSON keeps zero new parser dependencies while remaining 100% git-diffable and JSON-Schema-validated via `zod`.)*

## Typed Vocabulary & Provenance
- **Verbs:** `reads | writes | emits | handles | influences | constrains | enables | persists | restores | verifies`
- **Provenance:** `extracted | declared | observed | suggested | accepted`
- Agent-suggested relationships remain `suggested` (provisional) until verified by tests/implementation or architectural review.
- `scripts/semantic-registry.ts` validates that every `implementation.file` exists, every `symbol` appears in that file, and every `from`/`to` concept ID resolves with zero duplicates.
