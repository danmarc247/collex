# Verification for restore-orbital-arrivals

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening | `tests/unit/rulebook/camera-controls.test.ts` | Collex-dz7i.1 | PASS (2026-12-22, 3388ab50+local) Two uninterrupted turns over 360 fixed frames, original heading and zoom restored |
| Travel | `tests/unit/game/levelViews.test.ts`, `tests/unit/hud/orbitalTransitionOverlay.test.ts`, `tests/unit/rulebook/camera-controls.test.ts` | Collex-dz7i.1 | PASS (2026-12-22, 3388ab50+local) Post-warmup start, alternating variants, fade envelope, interrupted opening into a 650 ms hub sweep |
| Motion preferences | `tests/unit/game/levelViews.test.ts` | Collex-dz7i.1 | PASS (2026-12-22, 3388ab50+local) No effects under reduced motion or test mode, camera only under reduced flashing |

Chromium WebGL 2 passed all four cases in `tests/e2e/title-before-level.spec.ts` and `tests/e2e/zone0-tutorial-ui.spec.ts`. The tutorial corridor remained playable after the orbit. Travelling to Outpost-04 during the opening replaced its effect with a different variant and faded it out.

Owner review 13 on 23 December 2026 — Review again. Keep the effect and propose a shorter duration.

Owner #13 requested a shorter effect. Collex-dz7i.2 proposes one turn over three seconds instead of two over six. Debug → REVIEW offers both with the Zone 0 seed fixed. Hub and regular travel timings are unchanged. Owner playtest pending.
