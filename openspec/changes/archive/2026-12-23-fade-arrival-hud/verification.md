# Verification for fade-arrival-hud

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Orbit | `tests/browser/arrivalHud.browser.test.ts`, `tests/unit/game/levelViews.test.ts` | Collex-rq0r.1 | PASS (2026-12-22, 3bff5c4c+local) Opening, zone and hub camera clocks hide the HUD through 74%, reach half opacity at 87.5%, then restore the normal styles. Travel retains its loading label only. |
| Bypass | `tests/browser/arrivalHud.browser.test.ts`, `tests/unit/game/levelViews.test.ts` | Collex-rq0r.1 | PASS (2026-12-22, 3bff5c4c+local) No active sweep and bypass restore visibility. Reduced motion skips the camera move. |

Chromium WebGL 2 in `tests/e2e/zone0-tutorial-ui.spec.ts` checks the gameplay layer, destination caption and FPS panel during the live sweep, then checks the normal interface after the camera settles. Local review captures are in `review/2026-12-22/arrivals/clean-orbit.png` and `review/2026-12-22/arrivals/settled.png`.

Owner review 13 on 23 December 2026 — Review again. Keep the effect and propose a shorter duration.
