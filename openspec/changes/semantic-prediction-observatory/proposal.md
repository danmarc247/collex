# Proposal: P5 — Semantic Prediction Observatory & Concurrent Agent Coordination

## Why

`scripts/observe-ci.ts` compares predicted verification gates against CI outcomes, but does not measure whether semantic dependency predictions actually match observed gameplay/simulation effects across a seeded corpus, nor does it detect **semantic claim collisions** between concurrent coding agents editing disjoint files that alter the same domain invariant.

## What Changes

1. **Pre-Change Prediction Manifests & Seeded Comparative Runner (`scripts/prediction-observatory.ts`):**
   - Records `predictedAffected` and `predictedUnaffected` concepts before a change.
   - Runs controlled seeded comparative simulations (baseline vs. candidate across a fixed seed corpus, piloting `RATING.stillSteps` 480 → 960) measuring Friction over time, elite promotions, Tier 6 loot weights, loot distribution, damage received, and completion times.
   - Computes empirical metrics strictly over observed behaviours: `impact_recall`, `impact_precision`, `missed_failures`, `unexpected_changes`, `verification_reduction`, `evidence_reuse`, and `reconciliation_lag`.
2. **Concurrent Agent Semantic Coordination (`engineering/policies/coordination.rego` + Beads Domain-Intent Claims):**
   - Extends Beads claim metadata with `{ writes, affects, preserves, baseline }` domain concepts.
   - Detects semantic intersections across active claims (`same_state_writer`, `same_invariant`, `writer_consumer`, `shared_downstream_outcome`, `unrelated`) and outputs proportional coordination responses without unnecessarily serializing unrelated work.
3. **Graduated Rollout Policy (`Observe` → `Compare` → `Advise` → `Enforce` → `Optimize`)** documented and enforced via `scripts/observe-ci.ts`.
