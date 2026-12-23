# Verification Plan: Compact Unified Action and 4-Skill Dock

## Scenario-to-Test Traceability

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Core actions and 4 configurable skills share one horizontal row | `tests/e2e/ui-menus-and-hud.spec.ts` | `Collex-04z7` | PASS (2026-12-21, rev 043f94e) — `playwright test tests/e2e/ui-menus-and-hud.spec.ts` |
| Skill slot displays cooldown, energy insufficiency, and empty-slot configurator trigger | `tests/unit/hud/actionDock.test.ts` | `Collex-04z7` | PASS (2026-12-21, rev 043f94e) — `vitest run tests/unit/hud/actionDock.test.ts` |
| Single stim counter updates in place | `tests/unit/hud/actionDock.test.ts` | `Collex-04z7` | PASS (2026-12-21, rev 043f94e) — `vitest run tests/unit/hud/actionDock.test.ts` |
| High-contrast skin disables idle auto-fade | `tests/unit/hud/actionDock.test.ts` | `Collex-04z7` | PASS (2026-12-21, rev 043f94e) — `vitest run tests/unit/hud/actionDock.test.ts` |

## Owner Visual Sign-Off (Manual Gate)

The owner approved the current dock visuals on 2026-12-22 (Collex-qy1a).

Owner review 17 on 23 December 2026 — Approved. Keep compact dock and skill bar mirror, subject to the 4K sizing in decision 1.

At `206f6350` on 23 December 2026 the production tactical HUD and skill configurator checks passed in the full 105-test run. Decision 1 was applied at `f772eb8f`. The 68 CSS pixel limit applies at standard desktop scale, before the approved 4K zoom. The dock unit tests passed again at `4441a529`.
