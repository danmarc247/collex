# Verification Traceability: clean-layer-boundaries-architecture

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.4):
- Arch & policy suites: `.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `boundaries.test.ts` (layer boundaries, barrel facades, read-only invariants, OPA parity)
- Unit suites: `hud-decoupling` and `composition-root` (HUD state/intent isolation and `game.ts` unidirectional wiring)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation rejects three, engine, game, and browser globals | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Engine never imports game modules or sim mutators | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| View layer has zero HUD imports and zero sim mutations | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| HUD has zero direct sim, view, or story imports | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Three imports in HUD are restricted to isolated preview adapter | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Composition root wires all five layers unidirectionally | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Every subsystem exposes an index barrel facade | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Cross-subsystem deep internal imports fail architecture check | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Dependency-cruiser and OPA policies agree with zero violations | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Full verification gate passes after layer boundary enforcement | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
