# Verification for save-recovery-and-resume

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Copy after five minutes | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Slots stay apart | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| New character in a used slot | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Restore a copy | `tests/browser/saveCopies.browser.test.ts`, `tests/e2e/save-reload.spec.ts` | Collex-lmux | PASS 2026-12-22 at 5bccbb35 — A level-zero save restores the latest valid copy. The title names its level and age. |
| Nothing readable | `tests/unit/game/saveCopies.test.ts`, `tests/e2e/save-reload.spec.ts` | Collex-lmux | PASS 2026-12-22 at 5bccbb35 — Export includes the raw save and both copies. Escape and Continue keep the original safe until Start over. A stale dialog cannot reset a different character. |
| Storage full | `tests/browser/saveCopies.browser.test.ts`, `tests/unit/game/leaveSave.test.ts` | Collex-lmux | PASS 2026-12-22 at b277b4da — Chromium injected IndexedDB quota errors. Two consecutive saves displayed the warning without capturing input or interrupting play |
| Storage works again | `tests/browser/saveCopies.browser.test.ts`, `tests/unit/game/leaveSave.test.ts` | Collex-lmux | PASS 2026-12-22 at b277b4da — A successful write cleared the warning and a new character record was readable. Overlapping saves reported in request order |
| Tab closed | `tests/unit/game/leaveSave.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Tab closed: the write has started before the pagehide handler returns |
| Next floor | `tests/unit/game/leaveSave.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Next floor: the save names the Zone and floor 2 |
| Resume | `tests/unit/sim/zoneRuns.test.ts`, `tests/e2e/save-reload.spec.ts`, `tests/browser/hud.browser.test.ts` | Collex-1s5i.7 | PASS 2026-12-23. At 8b588bec the level-eight character launched directly with floor 3 saved. Unit tests checked the seed, enemy count, XP and equipment. Chromium checked that Pause sends travel to the outpost and resumes play. |
| No resume after death | `tests/unit/sim/zoneRuns.test.ts`, `tests/e2e/save-reload.spec.ts` | Collex-lmux | PASS 2026-12-22 at 5bccbb35 — A save captured after death continues at the outpost without a floor offer. |
| No resume into the finale | `tests/unit/sim/finaleRuntime.test.ts`, `tests/e2e/save-reload.spec.ts` | Collex-lmux | PASS 2026-12-22 at b277b4da — All four endings reloaded in the hub without a floor offer. Playwright continued the completed campaign at level 30 in the outpost |
| Unfinished prologue | `tests/unit/sim/zoneRuns.test.ts`, `tests/e2e/save-reload.spec.ts` | Collex-lmux | PASS 2026-12-22 at b277b4da — The corridor entrance was restored without a floor offer and Playwright continued the saved dash step |
| Reload does not farm | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| The rest still pays | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Out and in again | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Next run | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Next run: a cleared Zone has a new seed and everything pays · Next run: a cleared Zone has a new seed and is not offered · Next run: a cleared Zone has a new seed and is not offered |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — a run save round trips under collex.save.v1 and validates with the simulation schema |
| Duplicate item ids | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — duplicate bag ids trigger backup recovery |
| Level and XP survive | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — level seven and 55 XP restore combat health and the next threshold |
| Invalid level or XP | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — level 0, XP 0 · level 100, XP 0 · level 3.5, XP 0 · level 7, XP 1000000 · XP at the exact next-level boundary is invalid |

## Integrated run on 23 December 2026

A clean checkout of `fccc1595` passed `npm run verify` in one run. TypeScript,
Biome, module boundaries, file size limits, the production build and the trace
baseline passed. Vite still warned about large chunks. The subsequent
`npm run bench` used the same checkout.

```text
Unit        4996 passed | 2 skipped | 1 todo
Chromium     849 passed
Playwright   104 passed (17.8m)
OpenSpec     186 passed, 0 failed
Bench          4 passed
```
