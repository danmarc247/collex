# Semantic Dependency Registry

## ADDED Requirements

### Requirement: Schema-validated domain concept and relationship registry
The repository SHALL maintain versioned domain concepts and typed 10-verb relationships with explicit provenance under `engineering/semantics/` validated against JSON schemas.

#### Scenario: Friction vertical slice traces RATING.stillSteps to elite promotion and Tier 6 loot
- **WHEN** `buildSemanticGraph` compiles `engineering/semantics/` and traverses downstream from `RATING.stillSteps`
- **THEN** the generated graph deterministically reaches `player.stillness`, `rating.friction`, `combat.elite-promotion`, and `economy.tier6-weight` with typed relationship verbs and provenance

#### Scenario: Missing symbols, duplicate IDs, and dangling concept references fail validation
- **WHEN** a concept references a non-existent source file/symbol or a relationship references an unknown concept ID
- **THEN** `validateSemanticRegistry` rejects the registry with an explicit diagnostic error

### Requirement: Tuning constant and persistence candidate extraction
`scripts/semantic-deps.ts` SHALL extend static extraction to discover tuning constant consumers (`src/sim/tuning.ts`) and save serialization/restoration edges (`persists` / `restores`) as `extracted` candidates.

#### Scenario: Tuning constant consumers are extracted automatically
- **WHEN** `extractSemanticDependencies` scans `src/sim/`
- **THEN** consumers of `RATING.stillSteps` (e.g., `src/sim/systems/player.ts`) are emitted as deterministic candidate edges
