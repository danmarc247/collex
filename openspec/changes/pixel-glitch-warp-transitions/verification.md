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
| Test mode and reduced motion bypass | `tests/unit/game/levelViews.test.ts`, `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-lmux | PASS 2026-12-22 at 7f7c0ad9 — Tracked all fade writes through Zone 0 deployment under the test flag, test URL, game motion setting and OS motion preference. The shader stayed at zero and the orbital overlay did not play. |
