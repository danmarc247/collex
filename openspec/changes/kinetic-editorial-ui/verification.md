# Verification Traceability (`kinetic-editorial-ui`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Character split accessibility and idempotence | tests/browser/kineticUi.browser.test.ts | Collex-6ke | vitest browser pass |
| Rapid dialog toggle kills prior tweens | tests/browser/kineticUi.browser.test.ts | Collex-6ke | vitest browser pass |
| Micro-glitch suppressed under reduced motion | tests/browser/kineticUi.browser.test.ts, tests/browser/reducedMotion.browser.test.ts | Collex-6ke | vitest browser pass |
| Zero resting distortion during normal play | tests/browser/renderer.browser.test.ts | Collex-6ke | vitest browser pass |
| Streak pulse snaps to scale 1 in test mode | tests/browser/kineticUi.browser.test.ts | Collex-6ke | vitest browser pass |
| Owner review on title screen, hover focus rail, and warp glitch | Manual WebGPU & ?forceWebGL=1 gameplay review | Collex-6ke | Pending owner sign-off |
