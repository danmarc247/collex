# Verification Traceability (`world-combat-text`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pool cap by quality tier | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass (suite passed 2026-12-22) |
| WebGL 2 fallback compatibility | `tests/browser/worldText.browser.test.ts` | Collex-4wt | Vitest passed 2026-12-22 |
| Critical hit and boss callouts | `tests/browser/worldText.browser.test.ts` | Collex-4wt | Vitest passed 2026-12-22 |
| Level change clears active callouts | `tests/browser/worldText.browser.test.ts` | Collex-4wt | Vitest passed 2026-12-22 |
| Rare and higher drops spawn banners | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass (suite passed 2026-12-22) |
| Lifetime expiration | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass (suite passed 2026-12-22) |
| Toggling combatText off and on | `tests/browser/worldText.browser.test.ts` | Collex-4wt | Vitest passed 2026-12-22 |

## Additional checks outside the current scenarios

- Owner review on world combat text captures — Manual WebGPU & ?forceWebGL=1 gameplay screenshot review — Collex-4wt — Owner approved the visual design on 2026-12-22 (Collex-qy1a). Backend capture checks remain separate.
