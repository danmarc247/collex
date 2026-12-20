# Semantic Dependency Tracking

## ADDED Requirements

### Requirement: Deterministic multi-channel semantic dependency extraction
The repository SHALL provide a deterministic semantic dependency extractor (`scripts/semantic-deps.ts`) that discovers implicit producer-to-consumer relationships across ECS traits (`ecs_trait`), event channels (`event_channel`), Ink story symbols (`ink_symbol`), asset keys (`asset_key`), and HUD contracts (`hud_contract`) without requiring direct static `import` edges between producer and consumer.

#### Scenario: ECS trait producer-to-consumer edge detected without direct import
- **WHEN** a simulation system writes a Koota trait (e.g., `entity.set(Health, ...)`) and a separate view or simulation module reads that trait (e.g., `entity.get(Health)` or `world.query(Health)`) without importing the writer
- **THEN** `extractSemanticDependencies` emits a deterministic `ecs_trait` edge from producer to consumer with `symbol: "Health"` and excludes self-edges

#### Scenario: Ink story knot definition linked to TypeScript runtime consumer
- **WHEN** a `story/*.ink` file defines a knot (`=== greet_solis ===`) and a TypeScript module under `src/` references `'greet_solis'`
- **THEN** `extractSemanticDependencies` emits an `ink_symbol` edge from the `.ink` producer file to the TypeScript consumer file

#### Scenario: Event channel and asset key edges extracted deterministically
- **WHEN** one module emits an event channel or an asset exists under `public/assets/` and another module subscribes to that channel or references that asset path
- **THEN** `extractSemanticDependencies` emits sorted, deduplicated `event_channel` and `asset_key` edges that are identical across repeated runs

### Requirement: OPA verification policy escalates checks for semantic consumers
The OPA Rego v1 verification policy (`engineering/policies/dependencies.rego` and `engineering/policies/verification.rego`) and `scripts/impact-plan.ts` SHALL ingest `semantic_dependency_paths` and escalate required verification checks whenever a changed producer semantically impacts a consumer in another architectural layer.

#### Scenario: Sim producer with HUD or view semantic consumer escalates to browser and visual checks
- **WHEN** `impact_input` contains a changed `src/sim/` file that has a `semantic_dependency_paths` edge to a consumer in `src/game/hud/` or `src/game/view/`
- **THEN** OPA `collex.verification.plan` includes `browser_tests` and `visual_check` in `required_checks` and records the semantic impact in `supporting_evidence`

#### Scenario: Prose or data file with semantic consumer is never classified as verified_no_impact
- **WHEN** a changed file has an active edge in `semantic_dependency_paths`
- **THEN** OPA `collex.dependencies.has_tooling_consumer` evaluates to true and `impact_classification` is not `verified_no_impact`
