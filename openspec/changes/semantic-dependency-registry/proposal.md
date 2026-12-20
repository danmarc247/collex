# Proposal: P1 — Semantic Dependency Registry (Friction Vertical Slice)

## Why

`scripts/semantic-deps.ts` already extracts automated file-to-file edges across 5 code channels (`ecs_trait`, `event_channel`, `ink_symbol`, `asset_key`, `hud_contract`), but it lacks a versioned **behavioural domain graph** mapping named domain concepts, invariants, tuning constants, provenance levels, and multi-hop causal chains.

## What Changes

1. **Versioned Semantic Registry (`engineering/semantics/`):**
   - Schemas: `engineering/semantics/schemas/concept.schema.json` and `relationship.schema.json`.
   - 10-verb typed relationship vocabulary: `reads`, `writes`, `emits`, `handles`, `influences`, `constrains`, `enables`, `persists`, `restores`, `verifies`.
   - Provenance metadata on every edge: `extracted`, `declared`, `observed`, `suggested`, `accepted`.
2. **Friction Vertical Slice Pilot (`concepts/` & `relationships/`):**
   - Author concepts and relationships for `rating` (`RATING.stillSteps` → `player.stillness` → `rating.friction` / `Run.friction`), `combat` (`combat.elite-promotion`, `combat.loot-context`), and `economy` (`economy.tier6-weight`, `economy.reward-distribution`), plus invariants (e.g., Friction `[0..100]`, Tier 6 min level `>= 25`).
3. **Hybrid Graph Builder & Validator (`scripts/semantic-registry.ts`):**
   - Merges authored YAML/JSON concept & relationship files with automated static extraction (including tuning constant consumption and save serialization/restoration) from `scripts/semantic-deps.ts`.
   - Emits deterministic `engineering/semantics/generated/graph.json` and fails validation on missing symbols, duplicate IDs, or dangling references.
