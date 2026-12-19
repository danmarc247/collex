# Verification Traceability (`world-combat-text`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pool cap by quality tier | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass |
| WebGL 2 fallback compatibility | tests/browser/worldText.browser.test.ts | Collex-4wt | vitest browser pass |
| Critical hit and boss callouts | tests/unit/fx/worldText.test.ts, tests/browser/worldText.browser.test.ts | Collex-4wt | vitest unit + browser pass |
| Level change clears active callouts | tests/browser/worldText.browser.test.ts | Collex-4wt | vitest browser pass |
| Rare and higher drops spawn banners | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass |
| Lifetime expiration | tests/unit/fx/worldText.test.ts | Collex-4wt | vitest unit pass |
| Toggling combatText off and on | tests/browser/worldText.browser.test.ts, tests/browser/saveSettings.browser.test.ts | Collex-4wt | vitest browser pass |
| Owner review on world combat text captures | Manual WebGPU & ?forceWebGL=1 gameplay screenshot review | Collex-4wt | Pending owner sign-off |
