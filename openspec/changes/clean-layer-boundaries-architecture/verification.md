# Verification Traceability: clean-layer-boundaries-architecture

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.4):
- Arch & policy suites: `.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `boundaries.test.ts` (layer boundaries, barrel facades, read-only invariants, OPA parity)
- Unit suites: `hud-decoupling` and `composition-root` (HUD state/intent isolation and `game.ts` unidirectional wiring)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation rejects three, engine, game, and browser globals | Planned arch test (layer-boundaries) | TBD | Pending implementation |
| Engine never imports game modules or sim mutators | Planned arch test (layer-boundaries) | TBD | Pending implementation |
| View layer has zero HUD imports and zero sim mutations | Planned arch test (layer-boundaries) | TBD | Pending implementation |
| HUD has zero direct sim, view, or story imports | Planned unit test (hud-decoupling) | TBD | Pending implementation |
| Three imports in HUD are restricted to isolated preview adapter | Planned arch test (layer-boundaries) | TBD | Pending implementation |
| Composition root wires all five layers unidirectionally | Planned unit test (composition-root) | TBD | Pending implementation |
| Every subsystem exposes an index barrel facade | Planned arch test (barrel-facades) | TBD | Pending implementation |
| Cross-subsystem deep internal imports fail architecture check | Planned arch test (barrel-facades) | TBD | Pending implementation |
| Dependency-cruiser and OPA policies agree with zero violations | Planned arch test (policy-gates) | TBD | Pending implementation |
| Full verification gate passes after layer boundary enforcement | Planned unit test (ci-verify-gate) | TBD | Pending implementation |
