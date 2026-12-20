# Design: P5 — Semantic Prediction Observatory & Coordination

## Prediction Comparison
- Compares 5 strategies empirically on the Friction pilot and regression corpus:
  1. Agent reasoning alone
  2. Nx + structural dependencies
  3. Structural + Vitest recordings
  4. Structural + execution + semantic dependencies
  5. Full system with evidence reconciliation + OPA
- Unmeasured behaviours remain `unknown` and are excluded from precision/recall denominators.

## Concurrent Coordination (`coordination.rego`)
| Intersection | Coordination Response |
|---|---|
| Same state writer / same invariant | `strong_coordination` (block parallel merge until reconciled) |
| Writer and consumer | `dependency_notification` |
| Shared downstream outcome | `combined_verification` |
| Unrelated concepts | `independent_execution` |
