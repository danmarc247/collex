# Tasks

## 1. XState Overlay Machine Implementation

- [ ] 1.1 Create `src/game/hud/overlayMachine.ts` defining the XState v5 overlay machine with mutual exclusion across overlays and verify unit tests pass with `npm test`.
- [ ] 1.2 Implement scenario: Opening an overlay when another is open and verify test passes.
- [ ] 1.3 Implement scenario: Pressing Escape with an active overlay and verify test passes.
- [ ] 1.4 Implement scenario: Inspecting overlay state in tests and verify test passes.

## 2. Integration and Verification

- [ ] 2.1 Integrate overlay machine with `src/game/flow.ts` and verify game flow integration tests pass with `npm test`.
- [ ] 2.2 Run `npm run verify` and ensure all tests, typechecks, lints, and spec traces pass successfully.

## Workflow follow-up

- Archive the change after review.
- Verify the archived result.
