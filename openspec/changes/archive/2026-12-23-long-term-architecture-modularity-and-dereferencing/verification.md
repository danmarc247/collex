# Verification: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Scenario-to-Test Mapping

- **Scenario S-01 (Simulation World Disposal Reclaims All Memory)** covers two live worlds with overlapping pack and attack schedules. A separate Node process with explicit GC checks 20 destroyed worlds and their associated caches against a live control. This checks reachability, not the operating system’s memory accounting.
  The previous plan assumed that library call counts belonged to a world. Library Lab also counts boot and engine calls. `tests/unit/architecture/usage.test.ts` checks the write-only simulation API and the bounded session store. `tests/unit/architecture/adapterRules.test.ts` rejects direct access from the simulation.
- **Scenario S-02 (Module Disposal Cleans Up All DOM and Global Listeners)** exercises 20 Chromium HUD, input, viewport and ticker lifetimes with inventory open at disposal. The test spies directly on the window, document and canvas. It requires at least one registration per target and an aborted signal for every registration. Resize observers must also disconnect. The independent sector residency soak tracks evictions and estimated memory.
- **Scenario S-03 (Debug and Library Samples Route Through Adapters)** uses the same policy for source imports and resolved dependencies. The CLI fixture verifies approved imports and rejects all eleven unauthorized imports, including unresolved Anime.js and two private Three.js paths.
- **Scenario S-04 (Large Rosters and Service Files Are Modularized)** covers the six roster entry points, outpost services, character math and environmental traps. The standalone skill catalog was split in `2abdaf74` and removed from the live tree in `f4c390ab`. The traps entry point preserves 51 public symbols. Its ten modules range from 102 to 336 lines, with balance tables in `traps/tuning.data.ts`. The 500-line check applies without an exception.
- **Scenario S-05 (Registering Custom Simulation Phases and HUD Widgets)** covers widget order, nested registration, update-time mutations, external extensions, failed mounts and teardown via `tests/unit/hud/slotRegistry.test.ts`, `tests/unit/hud/skinRegistry.test.ts` and `tests/browser/hudLifecycle.browser.test.ts`. The live fixed step invokes ordered hooks after commands, movement, combat and world processing. Tests cover two worlds, mid-step registration, removal and reverse teardown after an exception. The collection probe keeps disposal handles alive to catch accidental retention.

## Integrated verification

On 23 December 2026, `npm run verify` exited successfully on the fixed revision
`0f35a5c4`. Type checking, lint, dependency and file-size checks, the production
build and the trace baseline passed. There were 5,011 passing unit tests, two
skips and one todo. Chromium passed 872 integration tests. Playwright passed all
104 end-to-end cases in 18 minutes. A separate `npx openspec validate --all --strict`
run passed all 186 items. The trace baseline still listed 451 inherited gaps
at that revision. This run predates the subsequent sector loader changes.

## Automated Validation Command
```bash
npx openspec validate long-term-architecture-modularity-and-dereferencing --strict
```

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation World Disposal Reclaims All Memory | `tests/unit/sim/worldCollection.test.ts`, `tests/unit/sim/tactics.test.ts`, `tests/unit/sim/bossAttackRange.test.ts` | Collex-glur.3 | PASS (2026-12-23, bb550031+local) Heap inspection traced the retained final world to the marked-attack scheduler. All 80 weak references cleared after isolation. |
| Module Disposal Cleans Up All DOM and Global Listeners | `tests/browser/hudLifecycle.browser.test.ts`, `tests/unit/engine/viewportCache.test.ts`, `tests/unit/engine/memorySoak.test.ts`, `tests/unit/hud/tickerPause.test.ts` | Collex-glur.13 | PASS (2026-12-23, 8e7344a7+local) 20 Chromium mount cycles and 20 sector residency cycles. Fixed the retained inventory visibility listener. |
| Debug and Library Samples Route Through Adapters | `tests/unit/architecture/adapterRules.test.ts`, `tests/unit/architecture/boundaries.test.ts`, `tests/browser/debugView.browser.test.ts` | Collex-glur.8 | PASS (2026-12-23, b6e57003+local) Library Lab runs through the adapters. The graph check passed for 1,331 modules and 6,010 dependencies. |
| Large Rosters and Service Files Are Modularized | `tests/unit/sim/enemyRosterExports.test.ts`, `tests/unit/sim/outpostServices.test.ts`, `tests/unit/hud/characterMathExports.test.ts`, `tests/unit/sim/trapsAndDestructibles.test.ts`, `tests/unit/module-size-budget.test.ts` | Collex-glur.11 | PASS (2026-12-23, 69f44b14+local) 259 tests passed. Compared complete state and event JSON across 100 seeds in five sectors with both the original and chain-blast fixtures. Both sets were byte-identical across the split. |
| Registering Custom Simulation Phases and HUD Widgets | `tests/unit/sim/phases.test.ts`, `tests/unit/sim/worldCollection.test.ts`, `tests/unit/hud/slotRegistry.test.ts`, `tests/unit/hud/skinRegistry.test.ts`, `tests/browser/hudLifecycle.browser.test.ts` | Collex-glur.12 | PASS (2026-12-23, 8aee8844+local) Ordered play widgets and world-local simulation phases release on teardown. The four benchmark checks passed. |

### Combat module split (6.4, Collex-glur.18)

On 23 December 2026 the 1,291-line combat module at `2c58c6f1` became a 54-line public entry and ten modules of at most 453 lines. A parser comparison matched all 48 declarations and registration statements verbatim after stripping export wrappers, with the same 112 source bindings. A replay of seeds 1–60 across Tenement, Stacks and Foundry (180 ticks each, attacks, dodges and direct enemy hits) produced byte-identical public export names, events and final summaries. Typecheck, lint, architecture and all 2,112 simulation and workflow tests passed. The boss choreography source guard now follows the combat modules.

### Actor view split (6.4, Collex-glur.18)

On 23 December 2026 the 1,501-line actor entry at `b12b3687` became a 453-line coordinator. Separate modules own actor state, rig lifetime, simulation reads, crowd drawing, combat overlays and the Proving Bay display. Typecheck, lint, architecture, 227 unit tests and 86 Chromium tests passed. The WebGL 2 draw counts and triangle counts matched the pre-split baseline in every wall mode. Software WebGPU matched those counts too. With a crowd and boss, solid peaked at 111 draws and 278,386 triangles, outline at 113 and 287,354, and both cut modes at 111 and 342,964. This checks rendering work, not target-device frame pacing.

### HUD entry points (6.2, Collex-glur.16)

The existing game and HUD sync coordinators are 498 and 186 lines. The CSS split at `a2bad017` preserved all four production stylesheets byte for byte. Seven text modules now hold panel and outpost copy, with the original named exports and property order in `strings.ts`. On 23 December 2026 the full serialized vocabulary, including formatter source with normalized whitespace, compared byte for byte against `a2bad017`. Typecheck, lint, dependency and size checks, 902 unit tests and 128 Chromium tests passed.

### Campaign flow split (6.3, Collex-glur.17)

On 23 December 2026 a syntax-tree comparison against `a362a565` matched all 99 declarations and registrations verbatim. The 203 imported bindings retained their sources, including the direct re-export of `computeDeathPenalty`. The three public flow entries keep their exports and sector registration order. Sector folders now own their types, live state, hub transitions and boss steps. Level entry and command dispatch each stay in one ordered function for this move.

A replay visited each of the 15 zones from its outpost, one world at a time. Each ran 240 ticks with autoplay and seeded stim, unequip and respawn commands. The per-zone hashes matched over every tick's summary, events and draws from combat, loot and spawn, plus the final save. Typecheck, lint, dependency and size checks, and 2,070 simulation, finale and architecture tests passed.

### Simulation tuning and impact checks (6.3, Collex-glur.17)

On 23 December 2026 all serialized tuning exports matched `81036947` exactly after the move into player, weapons, enemies, world and progression modules with one shared angle conversion. The balance policy and semantic dependency tests both exposed gaps when values moved behind re-exports. They now follow the new files, including the stillness threshold in `tuning/progression.ts`. All 50 OPA tests, 25 focused impact tests and 2,114 workflow and simulation tests passed. No tuning value changed. The 57-line save entry already delegates to save modules. The 244-line creation sequence stays intact per design §7.6.

### Enemy and boss modules (6.4, Collex-glur.18)

- `12576574` separates spawn, roaming, warning, strike and crowd work. Both the 60 seeded fights and 15 campaign zones matched their earlier runs. The 2,026 simulation tests include independent separation buffers and forced collection across 20 disposed worlds. All four benchmarks passed.
- `5d94a2c1` splits Foundry hazards into twelve modules. All 69 declarations and five imports matched the original. Twenty seeds ran 600 steps in each of four locations, matching the original step results, HUD snapshots and final states. The 43 focused unit and ten Chromium tests passed.
- On 23 December 2026 both choreography entries were split against `5d94a2c1`. All 131 declaration syntax trees matched. Fifty seeds ran both boss sequencers for 1,200 ticks with identical events, snapshots and public runtime exports. Typecheck, lint, dependency and size checks, 230 focused unit tests and 53 Chromium tests passed. Source guards follow the module folders.

### Audio modules (6.4, Collex-glur.18)

The split at `741002b6` preserved serialized values and order for all 282 sound definitions, 492 event bindings, light and tension tables, and generated ZzFX arrays. The ambience scheduler continues to use the engine's existing context, random stream, noise buffers and buses. An offline Chromium comparison on 23 December rendered six seconds of stereo audio at 48 kHz in each of eight zones. Raw sample hashes varied even between runs of the original engine. The maximum channel RMS difference was 1.37 × 10⁻⁷ between two original renders and 1.34 × 10⁻⁷ between original and refactored renders. All reported peak and RMS levels matched to 0.1 dB.

### Final module and dependency checks (6.4, Collex-glur.18)

At `67a3899b` the size gate covered 1,459 source files. None exceeded 800 lines.
Fifty pre-existing files still have a limit above 500. The largest is the
797-line skill panel. The module dependency check found no cycles or layer violations.

- The level view delegates outpost mounting and cleanup to the module extracted in `df80c558`. The entry is now 426 lines.
- Ailments (`23d36c73`) passed 204 tests and reproduced 60 fights and 15 campaign runs. Skills (`afd7020b`) passed 112 tests and reproduced all 15 campaign runs. Syntax tree comparisons matched 55 and 54 declarations respectively.
- Generation (`0295b0d3`) preserved serialized levels for seeds 0 through 24 in Tenement, Foundry and Stacks at depths 1, 3, 7 and 15. All 300 matched. Level tests passed 284 with one skipped.
- The debug gallery (`67d776e1`) uses the manifest's 73 preview paths and the renderer's wall selector. Eight unit and 13 Chromium tests passed. The generated asset gallery Markdown matched byte for byte.
- Playing widgets and outpost panels (`bd0ce868`) passed 513 unit and 140 Chromium tests. The death pool (`67a3899b`) passed 200 unit and 11 Chromium tests. WebGL 2 and WebGPU matched the earlier draw and triangle counts in all four wall modes. These software renderer checks do not certify hardware frame pacing.

### Listener and boot ownership (Collex-glur.20)

Revision `6041fbd2` passed 1,219 unit tests and 101 Chromium checks. The first
direct listener audit found two window key bindings and one resize handler
without signals. A replaced boot still counted faults on both error channels.
The tests now exercise controller cancellation, including all three successive
pixel-density listeners after two display changes.

`tests/browser/bootLifetime.browser.test.ts` holds the first view factory open
with a recovery notice mounted. An abort releases the HUD immediately and
disposes the late view on arrival. A failed factory removes the HUD and releases
its shared resources once. Neither path persists an incomplete startup. The
first-launch notice is independently cancellable. The boot controller releases
a late audio context if the renderer fails before the game takes ownership.

### Remaining entry points and data tables (Collex-glur.21)

The dependency check at `cef4f946` passed for 1,496 modules and 6,863 edges.
The size gate covered 1,472 TypeScript and CSS sources. No source exceeded
800 lines. The 46 remaining historical limits over 500 lines are recorded
in `engineering/file-size-limits.json`. New files have a 500-line limit.

| Entry | Lines | Verification |
| --- | ---: | --- |
| `src/sim/level/placement.ts` | 454 | `a16524e2` reproduced 300 levels byte for byte. 287 level tests passed and one was skipped. Nearest-cell selection matched a full sort in 500 generated cases. |
| `src/game/view/fx/index.ts` | 487 | `172d410a` passed 224 unit and 11 Chromium tests. Peak draws and triangles matched across eight WebGL 2 and WebGPU wall modes. Idle telegraphs and pending effect drains return immutable empty arrays. |
| `src/game/hud/index.ts` | 492 | `a67246e8` passed 513 unit and 140 Chromium tests. Input capture precedes widget handlers, which share the HUD abort signal. |
| `src/engine/audio/engine.ts` | 483 | `34a9af5b` passed 135 unit and 30 Chromium tests. Listener travel preserves the voice slots of retained lights. The nearest six matched a stable full sort in 500 generated cases. |

The audio graph comparison used two renders of the original engine and one
of the extracted engine across eight zones, six seconds per zone at 48 kHz
stereo. Worst RMS differences were 1.24e-7 between controls and 1.21e-7
across the split. Worst absolute sample differences were 9.56e-7 and 9.62e-7.
The final selector then reused storage between calls. For 10,000 selections
from 64 lights the median of 13 Node runs fell from 16.46 ms to 5.16 ms.
This microbenchmark excludes Web Audio scheduling and playback.

Revision `cef4f946` separates the skill and ailment tables in
`definitions.data.ts` from the ECS trait, progression gates and type guard.
All 150 focused tests passed. Replaying 60 fights and 15 campaigns reproduced
the saved results byte for byte.

### Integrated verification checkpoint

The full `npm run verify` on `bf904bfb` passed 5,069 unit tests, 880 Chromium
integration tests and all 104 Playwright cases. Two unit tests were skipped
and one was marked todo. This checkpoint predates the final splits above.
Strict validation on `34a9af5b` passed 186 items. All five scenarios in this
change had passing evidence, with no new gaps against the project baseline.

The subsequent shared-checkout unit run started at `cef4f946` passed 5,079 tests with two skips and one todo. The combat-label experiment began during that run, so the fixed-revision checkpoint above remains the integrated reference.
