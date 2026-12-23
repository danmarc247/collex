# Verification: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Scenario-to-Test Mapping

- **Scenario S-01 (Simulation World Disposal Reclaims All Memory)**: Planned unit test (`tests/unit/sim-memory-dereferencing.test.ts`) verifying weak reference cleanup and zero cross-world leaks across multiple simulated worlds.
- **Scenario S-02 (Module Disposal Cleans Up All DOM and Global Listeners)**: Planned unit test (`tests/unit/resource-lifecycle.test.ts`) verifying `AbortController` signal abortion and 20-cycle asset residency soak test stability in `AssetResidencyTracker`.
- **Scenario S-03 (Debug and Library Samples Route Through Adapters)** uses the same policy for source imports and resolved dependencies. The CLI fixture verifies approved imports and rejects all eleven unauthorized imports, including unresolved Anime.js and two private Three.js paths.
- **Scenario S-04 (Large Rosters and Service Files Are Modularized)**: `npm run architecture:check` runs the size check (tests: `tests/unit/module-size-budget.test.ts`): a new file in `src/` has at most 500 lines, a larger one has a stored limit in `engineering/file-size-limits.json` that only goes down. Rosters, outpost services and character math are split; `trapsAndDestructibles.ts` is still open (task 4.2).
- **Scenario S-05 (Registering Custom Simulation Phases and HUD Widgets)**: Planned integration test (`tests/unit/composable-registry.test.ts`) verifying ordered execution and lifecycle disposal of registered simulation phases and HUD slots.

## Automated Validation Command
```bash
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH" && npx openspec validate long-term-architecture-modularity-and-dereferencing --strict
```

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation World Disposal Reclaims All Memory | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
| Module Disposal Cleans Up All DOM and Global Listeners | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
| Debug and Library Samples Route Through Adapters | `tests/unit/architecture/adapterRules.test.ts`, `tests/unit/architecture/boundaries.test.ts`, `tests/browser/debugView.browser.test.ts` | Collex-glur.8 | PASS (2026-12-23, b6e57003+local) Library Lab runs through the adapters. The graph check passed for 1,331 modules and 6,010 dependencies. |
| Large Rosters and Service Files Are Modularized | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
| Registering Custom Simulation Phases and HUD Widgets | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
