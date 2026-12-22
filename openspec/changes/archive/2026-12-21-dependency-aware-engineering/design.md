# Design: Dependency-Aware Engineering Infrastructure

- **Skills:** `superpowers`, `analyze-impact`, `verify-change`, `verify-game`, `test-strategy`, `review-change`, `audit-engineering`, `maintain-knowledge`.
- **Rules:** Follow [`AGENTS.md`](../../../../AGENTS.md), [`INTENTION.md`](../../../../INTENTION.md), and [`ARCHITECTURE.md`](../../../../ARCHITECTURE.md).

## Ownership Boundaries

- **OpenSpec:** Behaviour, requirements, acceptance scenarios, traceability (`verification.md`).
- **Beads + Dolt:** Work items, dependencies, ownership, execution state, versioned project memory.
- **Superpowers:** Engineering methodology (TDD, debugging, review, verification).
- **dependency-cruiser:** Source-level static import graph, boundary enforcement, reverse importers (`src/`, `tests/`, `scripts/`).
- **Nx:** Logical project graph, task graph, local cache, machine-readable affected analysis.
- **Vitest:** Observed runtime test-module dependencies (`experimental.recordDependencies`).
- **OPA (Rego v1):** Executable verification, architecture, and dependency policies (`engineering/policies/*.rego`).
- **Deterministic Executor (`scripts/impact-plan.ts`):** Gathers facts (Git diff, dependency-cruiser JSON, Nx affected JSON, Vitest recorded deps, OpenSpec traceability), invokes `opa eval`, validates output against `engineering/schemas/verification-plan.schema.json`, and maps approved check IDs to a fixed command registry.

## Architecture & Decision Flow

```mermaid
flowchart LR
  git["Git diff / --files"] --> collector["scripts/impact-plan.ts"]
  dc["dependency-cruiser JSON"] --> collector
  nx["Nx affected JSON"] --> collector
  vt["Vitest dependencies.json"] --> collector
  os["OpenSpec verification.md"] --> collector
  collector -->|"impact-input.json"| opa["OPA (Rego v1 policies)"]
  opa -->|"verification-plan.json"| exec["Controlled Command Registry"]
```

## Logical Nx Project Boundaries (Zero File Moves)

Keep existing directory layout untouched; declare logical projects via `nx.json` + targeted `project.json` configs:
`sim` (`src/sim`), `engine` (`src/engine`), `game` (`src/game`), `hud` (`src/game/hud`), `story` (`story`, `src/game/story`), `assets` (`assets-src`, `public/assets`), `engineering` (`engineering`, `scripts`, `.agents/skills`, `openspec`), `tests-unit` (`tests/unit`), `tests-browser` (`tests/browser`), `tests-e2e` (`tests/e2e`).

## Domain Dependency Experiment (`RATING.stillSteps` / Entropy)

Baseline trace confirmed in codebase (zero gameplay edits):
1. `src/sim/tuning.ts:434` (`RATING.stillSteps = 480`)
2. `src/sim/systems/player.ts:483–487` -> `addFriction(sim, RATING.stillFriction, 'stillness')`
3. `src/sim/systems/rating.ts:58–61` -> `Run.friction` (`0..100`) + `{ type: 'friction', delta, reason }`
4. `src/sim/systems/combat.ts:31, 99, 113` -> `elitePromotionChance(friction)`
5. `src/sim/items/tier.ts:25–30`, `src/sim/items/drops.ts:47–82`, `src/sim/economy/index.ts:276–280` -> Tier 6 (Artifact) weight & redaction/cipher drop scaling (compounded by elite multiplier)
6. `src/game/hudSync.ts:267, 524`, `src/game/view/actors/labels.ts:72`, `src/game/game.ts:527, 555` -> HUD Entropy meter, 3D floating text, audio mix
7. `src/sim/save.ts:105, 131`, `src/sim/summary.ts:64` -> `SaveData` & deterministic `snapshot()`

Notice why all 5 lenses are needed: static imports connect `tuning.ts -> player.ts -> rating.ts`, but **do not** show that `combat.ts` and `items/drops.ts` read the same `Run.friction` ECS trait written by `rating.ts` (an implicit data-flow dependency through ECS state!). Comparing all 5 mechanisms exposes exactly where static graphs underestimate domain impact.
