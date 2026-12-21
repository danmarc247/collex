# Verification Plan: Diegetic World-Space UI Prototype

## Scenario-to-Test Traceability

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Adapter skips GPU texture upload while unchanged | `tests/unit/worldUi/nativeCanvasAdapter.test.ts` | `Collex-d5xz.6` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/nativeCanvasAdapter.test.ts` |
| Adapter handles invalid or missing read-model inputs defensively | `tests/unit/worldUi/readModel.test.ts` | `Collex-d5xz.3` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/readModel.test.ts` |
| Renderer fallback parity under forceWebGL=1 | `tests/e2e/world-space-terminal.spec.ts` | `Collex-d5xz.12` | PASS (2026-12-21, rev 544a2a2) — `playwright test tests/e2e/world-space-terminal.spec.ts` |
| Resource disposal on scene exit | `tests/unit/worldUi/terminalLifecycle.test.ts` | `Collex-d5xz.7` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/terminalLifecycle.test.ts` |
| Deterministic simulation with and without terminal rendering | `tests/unit/worldUi/terminalLifecycle.test.ts` | `Collex-d5xz.11` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/terminalLifecycle.test.ts` |
| Terminal becomes available on proximity | `tests/unit/worldUi/interactionController.test.ts` | `Collex-d5xz.8` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/interactionController.test.ts` |
| Terminal displays authoritative equipment state | `tests/unit/worldUi/readModel.test.ts` | `Collex-d5xz.3` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/readModel.test.ts` |
| Operational Record and Sector Directives reflect live run state | `tests/unit/worldUi/presentation.test.ts` | `Collex-d5xz.4` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/presentation.test.ts` |
| Entropy changes presentation without corrupting gameplay readouts | `tests/unit/worldUi/presentation.test.ts` | `Collex-d5xz.4` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/presentation.test.ts` |
| Terminal captures interaction | `tests/unit/worldUi/interactionController.test.ts` | `Collex-d5xz.8` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/interactionController.test.ts` |
| Pointer movement outside terminal and keyboard operation | `tests/unit/worldUi/interactionController.test.ts` | `Collex-d5xz.8` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/interactionController.test.ts` |
| Terminal disconnects and restores gameplay control | `tests/unit/worldUi/interactionController.test.ts` | `Collex-d5xz.8` | PASS (2026-12-21, rev 544a2a2) — `vitest run tests/unit/worldUi/interactionController.test.ts` |

## Owner Visual Sign-Off (Manual Gate)

Per `AGENTS.md` Rule 13, agents do not self-approve look-and-feel changes. Visual appearance, oblique-angle readability, interaction feel, and Entropy narrative tone remain pending owner review.
