# Tasks: Combat Feel, Hitstop, and Telegraphs

## 1. Event hit-stop and input buffering
- [x] 1.1 Use the shared event table for critical and elite hit-stop.
- [x] 1.2 Hold the real-time accumulator in the game loop.
- [x] 1.3 Implement input buffering queue and dodge-cancel frame windows in player input handling.
- [ ] 1.4 Expose combat feel telemetry in `src/sim/summary.ts` (`snapshot().combat`).

## 2. Rendering Camera Kick and Telegraphs (`src/game/view/`)
- [ ] 2.1 Implement spring-damper directional micro-camera kick controller in `src/game/view/camera/cameraKick.ts`.
- [ ] 2.2 Implement animated mesh-line enemy/boss attack telegraphs using `THREE.LineSegments` and TSL shaders.
- [ ] 2.3 Implement reduced-motion setting support in view controllers to render static high-contrast rings.
- [ ] 2.4 Wire camera kick and telegraph render updates into `src/game/view/` sync loop.

## 3. Tests and Verification
- [x] 3.1 Unit test `tests/unit/sim/combatFeel.test.ts`: hitstop freeze duration, input buffering queueing, and dodge-cancel frame validation.
- [ ] 3.2 Browser test `tests/browser/combatFeel.browser.test.ts`: camera kick displacement, mesh-line telegraph rendering, and reduced-motion toggle.
- [ ] 3.3 Run `npm run verify` and reconcile `verification.md`.
