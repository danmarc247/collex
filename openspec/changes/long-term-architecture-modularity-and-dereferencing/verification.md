# Verification: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Scenario-to-Test Mapping

- **Scenario S-01 (Simulation World Disposal Reclaims All Memory)** covers two live worlds with overlapping pack and attack schedules. A separate Node process with explicit GC checks 20 destroyed worlds and 60 associated caches against a live control. This checks reachability, not the operating system’s memory accounting.
  The previous plan assumed that library call counts belonged to a world. Library Lab also counts boot and engine calls. `tests/unit/architecture/usage.test.ts` checks the write-only simulation API and the bounded session store. `tests/unit/architecture/adapterRules.test.ts` rejects direct access from the simulation.
- **Scenario S-02 (Module Disposal Cleans Up All DOM and Global Listeners)**: Planned unit test (`tests/unit/resource-lifecycle.test.ts`) verifying `AbortController` signal abortion and 20-cycle asset residency soak test stability in `AssetResidencyTracker`.
- **Scenario S-03 (Debug and Library Samples Route Through Adapters)** uses the same policy for source imports and resolved dependencies. The CLI fixture verifies approved imports and rejects all eleven unauthorized imports, including unresolved Anime.js and two private Three.js paths.
- **Scenario S-04 (Large Rosters and Service Files Are Modularized)** covers the six roster entry points, outpost services, character math and environmental traps. The standalone skill catalog was split in `2abdaf74` and removed from the live tree in `f4c390ab`. The traps entry point preserves 51 public symbols. Its ten modules range from 102 to 336 lines, with balance tables in `traps/tuning.data.ts`. The 500-line check applies without an exception.
- **Scenario S-05 (Registering Custom Simulation Phases and HUD Widgets)**: Planned integration test (`tests/unit/composable-registry.test.ts`) verifying ordered execution and lifecycle disposal of registered simulation phases and HUD slots.

## Automated Validation Command
```bash
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH" && npx openspec validate long-term-architecture-modularity-and-dereferencing --strict
```

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation World Disposal Reclaims All Memory | `tests/unit/sim/worldCollection.test.ts`, `tests/unit/sim/tactics.test.ts`, `tests/unit/sim/bossAttackRange.test.ts` | Collex-glur.3 | PASS (2026-12-23, bb550031+local) Heap inspection traced the retained final world to the marked-attack scheduler. All 80 weak references cleared after isolation. |
| Module Disposal Cleans Up All DOM and Global Listeners | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
| Debug and Library Samples Route Through Adapters | `tests/unit/architecture/adapterRules.test.ts`, `tests/unit/architecture/boundaries.test.ts`, `tests/browser/debugView.browser.test.ts` | Collex-glur.8 | PASS (2026-12-23, b6e57003+local) Library Lab runs through the adapters. The graph check passed for 1,331 modules and 6,010 dependencies. |
| Large Rosters and Service Files Are Modularized | `tests/unit/sim/enemyRosterExports.test.ts`, `tests/unit/sim/outpostServices.test.ts`, `tests/unit/hud/characterMathExports.test.ts`, `tests/unit/sim/trapsAndDestructibles.test.ts`, `tests/unit/module-size-budget.test.ts` | Collex-glur.11 | PASS (2026-12-23, 69f44b14+local) 259 tests passed. Compared complete state and event JSON across 100 seeds in five sectors with both the original and chain-blast fixtures. Both sets were byte-identical across the split. |
| Registering Custom Simulation Phases and HUD Widgets | Planned check in `tests/unit/architecture/boundaries.test.ts` | Collex-lmux | Pending |
