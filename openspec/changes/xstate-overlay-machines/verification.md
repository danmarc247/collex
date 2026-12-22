# Verification

## Plan Verification

- **Spec Traceability**: Mapped 1-to-1 against spec scenarios in `specs/xstate-overlay-machines/spec.md`.
- **Test References**: Planned unit and integration tests in `src/game/__tests__/overlayMachine.test.ts` and `src/game/__tests__/flow.test.ts`.
- **Verification Command**: `npm run verify` and `npm test`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay when another is open | Planned check in `tests/unit/hud/overlayMachine.test.ts` | Collex-lmux | Pending |
| Pressing Escape with an active overlay | Planned check in `tests/unit/hud/overlayMachine.test.ts` | Collex-lmux | Pending |
| Inspecting overlay state in tests | Planned check in `tests/unit/hud/overlayMachine.test.ts` | Collex-lmux | Pending |
