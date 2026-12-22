# Verification for save-recovery-and-resume

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Copy after five minutes | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Slots stay apart | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| New character in a used slot | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Restore a copy | `tests/browser/saveCopies.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Restore a copy: after five minutes of play the save before the last one comes back |
| Nothing readable | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Nothing readable: the stored data is kept before a new run writes to the slot |
| Storage full | Planned check in `tests/browser/saveCopies.browser.test.ts` | Collex-lmux | Pending |
| Storage works again | Planned check in `tests/browser/saveCopies.browser.test.ts` | Collex-lmux | Pending |
| Tab closed | `tests/unit/game/leaveSave.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Tab closed: the write has started before the pagehide handler returns |
| Next floor | `tests/unit/game/leaveSave.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Next floor: the save names the Zone and floor 2 |
| Resume | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Resume: corroded_noir goes on at the entrance of floor 3 · Resume: sodium_lightbox goes on at the entrance of floor 3 · Resume: bloom_gallery goes on at the entrance of floor 3 · Resume: white_void goes on at the entrance of floor 3 · Resume: splintered_web goes on at the entrance of floor 3 |
| No resume after death | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — No resume after death, neither before nor after the respawn |
| No resume into the finale | Planned check in `tests/browser/saveCopies.browser.test.ts` | Collex-lmux | Pending |
| Unfinished prologue | Planned check in `tests/browser/saveCopies.browser.test.ts` | Collex-lmux | Pending |
| Reload does not farm | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| The rest still pays | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Out and in again | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Next run | `tests/unit/sim/zoneRuns.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Next run: a cleared Zone has a new seed and everything pays · Next run: a cleared Zone has a new seed and is not offered · Next run: a cleared Zone has a new seed and is not offered |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — a run save round trips under collex.save.v1 and validates with the simulation schema |
| Duplicate item ids | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — duplicate bag ids trigger backup recovery |
| Level and XP survive | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — level seven and 55 XP restore combat health and the next threshold |
| Invalid level or XP | `tests/unit/game/saveCopies.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — level 0, XP 0 · level 100, XP 0 · level 3.5, XP 0 · level 7, XP 1000000 · XP at the exact next-level boundary is invalid |
