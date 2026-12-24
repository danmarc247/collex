# Verification for finish-death-and-tension-feedback

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Paid death | `tests/browser/deathRecap.browser.test.ts` | Collex-kue7 | Vitest passed 2026-12-23 at 4423d916 — only a paid death shows the booked loss; the owner accepted all open branches on 23 Dec 2026, merge 08dfb849 |
| Free death after a paid death | `tests/browser/deathRecap.browser.test.ts` | Collex-kue7 | Vitest passed 2026-12-23 at 4423d916 — only a paid death shows the booked loss; the owner accepted all open branches on 23 Dec 2026, merge 08dfb849 |
| Fluctuating tension | `tests/unit/audio/tensionFoley.test.ts` | Collex-0uid | Vitest passed 2026-12-23 at 4423d916 — only the first rise within 1200 ticks sounds; the owner accepted all open branches on 23 Dec 2026, merge 08dfb849 |
| Boss arrival and phase | `tests/unit/audio/tensionFoley.test.ts` | Collex-0uid | Vitest passed 2026-12-23 at 4423d916 — notifyTensionState fires escalation and boss klaxon cues on band and phase transitions; the owner accepted all open branches on 23 Dec 2026, merge 08dfb849 |
| Muted effects | `tests/unit/audio/tensionFoley.test.ts` | Collex-0uid | Vitest passed 2026-12-23 at 4423d916 — playTensionCue is a safe no-op when locked, muted, paused or disposed; the owner accepted all open branches on 23 Dec 2026, merge 08dfb849 |
