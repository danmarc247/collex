# Tasks: Diegetic World-Space UI Prototype

## 1. Specification, Evaluation & ADR

- [x] 1.1 Complete technology evaluation matrix and author ADR-0003 (`docs/engineering/decisions/ADR-0003-world-space-ui-strategy.md`)

## 2. Core World-Space UI Subsystem

- [x] 2.1 Implement WebGPU/WebGL2-safe TSL terminal screen node material in `src/engine/materials/terminalScreen.ts` (depends: 1.1)
- [x] 2.2 Implement immutable `TerminalReadModel`, theme tokens, and `WorldSpaceUIAdapter` contracts in `src/game/worldUi/types.ts` and `src/game/worldUi/readModel.ts` (depends: 1.1)
- [x] 2.3 Implement `TerminalPresentationController` with Idle/Proximity/Active/Submenu states and feature-flagged Entropy narrative variants in `src/game/worldUi/presentation.ts` (depends: 2.2)
- [x] 2.4 Implement industrial Canvas 2D layout renderer and UV hit-target map in `src/game/worldUi/canvasRenderer.ts` (depends: 2.3)
- [x] 2.5 Implement `NativeCanvasWorldSpaceUIAdapter` with dirty-revision gating and explicit GPU disposal in `src/game/worldUi/nativeCanvasAdapter.ts` (depends: 2.1, 2.4)

## 3. Outpost-04 Terminal & Interaction Integration

- [x] 3.1 Build physical `ComplianceTerminalView` (industrial casing, screen plane, status beacon, UV raycast, disposal) in `src/game/worldUi/terminalView.ts` (depends: 2.5)
- [x] 3.2 Implement `TerminalInteractionController` (proximity, keyboard/pointer routing, input capture, disconnect lifecycle, accessible DOM mirror) in `src/game/worldUi/interactionController.ts` and barrel `src/game/worldUi/index.ts` (depends: 3.1)
- [x] 3.3 Wire Compliance Terminal into Outpost-04 lifecycle, input capture gate, and test probe in `src/game/game.ts` (depends: 3.2)

## 4. Semantic Dependencies, Tests & Verification

- [x] 4.1 Register world-space UI semantic concepts and unidirectional relationships in `engineering/semantics/` and verify zero reverse dependencies (depends: 3.3)
- [x] 4.2 Add comprehensive unit and integration tests covering all OpenSpec BDD scenarios, edge cases, resource disposal, determinism, and scaling (depends: 3.3)
- [x] 4.3 Add Playwright E2E WebGL2 (`?forceWebGL=1`) verification and run full `npm run verify` + `npm run architecture:check` + `npm run impact` (depends: 4.1, 4.2)
