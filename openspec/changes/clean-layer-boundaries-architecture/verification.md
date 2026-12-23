# Verification Traceability: clean-layer-boundaries-architecture

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.4):
- Arch & policy suites: `.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `boundaries.test.ts` (layer boundaries, barrel facades, read-only invariants, OPA parity)
- Unit suites: `hud-decoupling` and `composition-root` (HUD state/intent isolation and `game.ts` unidirectional wiring)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation rejects three, engine, game, and browser globals | `tests/unit/sim-purity.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — Simulation purity and architecture tests passed. Dependency-cruiser found no engine, game or Three imports in simulation. |
| Engine never imports game modules or sim mutators | `tests/unit/architecture/boundaries.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — Dependency-cruiser and OPA found zero engine imports of game or simulation. Policy fixtures rejected both. |
| View layer has zero HUD imports and zero sim mutations | `tests/unit/architecture/boundaries.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Dependency-cruiser found no view imports of HUD. The view source scan found no simulation entry points or ECS writes. Hub render updates preserved run data. |
| HUD has zero direct sim, view, or story imports | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Three imports in HUD are restricted to isolated preview adapter | `tests/unit/architecture/boundaries.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — The hud-three-preview-only rule caught both debug imports before extraction. Dependency-cruiser and OPA passed after extraction. Library Lab passed in Chromium. |
| Composition root wires all five layers unidirectionally | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Every subsystem exposes an index barrel facade | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Cross-subsystem deep internal imports fail architecture check | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
| Dependency-cruiser and OPA policies agree with zero violations | `tests/unit/architecture/boundaries.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — Both policy engines returned zero violations across 5,405 dependencies. All 48 OPA tests passed, including engineering/policies/architecture_test.rego. |
| Full verification gate passes after layer boundary enforcement | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending implementation |
