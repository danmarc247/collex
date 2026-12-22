# Verification: pixel-glitch-warp-transitions

## Test Traceability
- Scenario: Warp transition activates pixel-glitch effect -> tested by `tests/browser/look.spec.ts` (or relevant existing test file)
- Scenario: Rest-state bypasses shader -> tested by `tests/browser/look.spec.ts`
- Scenario: Test mode and reduced motion bypass -> tested by `tests/browser/look.spec.ts`

## Commands
- `npm run verify`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Warp transition activates pixel-glitch effect | Planned check in `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-lmux | Pending |
| Rest-state bypasses shader | Planned check in `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-lmux | Pending |
| Test mode and reduced motion bypass | Planned check in `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-lmux | Pending |
