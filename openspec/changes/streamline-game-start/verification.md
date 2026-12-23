# Verification for streamline-game-start

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First boot after upgrade | `tests/browser/startup.browser.test.ts` | Collex-9lkz.1 | PASS (2026-12-22, f05a1113+local) Chromium IndexedDB reset and second boot |
| Loader audio | `tests/browser/startup.browser.test.ts` | Collex-9lkz.1 | PASS (2026-12-22, f05a1113+local) OfflineAudioContext peak, silence after fade and mute |
| Menu | `tests/e2e/new-game.spec.ts`, `tests/unit/hud/introLoader.test.ts` | Collex-9lkz.1 | PASS (2026-12-22, f05a1113+local) Chromium screenshots, keyboard order, Credits return and small windows |
| Start or resume | `tests/e2e/new-game.spec.ts`, `tests/browser/startup.browser.test.ts` | Collex-9lkz.1 | PASS (2026-12-22, f05a1113+local) Zone 0, selected class in save, continuation on reload and isolation across slots |

Owner review 12 on 23 December 2026 — Change approved once applied. Use “Choose chassis profile” and check player-facing uses of “class”.

Decision 12 applied. The creation title and accessible profile group now use chassis terminology. The roster test checks the title. Internal selectors retain their names.
