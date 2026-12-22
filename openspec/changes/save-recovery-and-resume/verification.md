# Verification Traceability: save-recovery-and-resume

The look and the words of the messages are not approved by these tests; that is up to the owner.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Round trip | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.11 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Duplicate item ids | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.11 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Level and XP survive | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.11 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Invalid level or XP | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.11 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Copy after five minutes | `tests/unit/game/saveCopies.test.ts` | Collex-1s5i.1 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/game/saveCopies.test.ts` |
| Slots stay apart | `tests/unit/game/saveCopies.test.ts` | Collex-1s5i.1 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/game/saveCopies.test.ts` |
| New character in a used slot | `tests/unit/game/saveCopies.test.ts` | Collex-1s5i.5 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/game/saveCopies.test.ts` |
| Restore a copy | `tests/browser/saveNotice.browser.test.ts` | Collex-1s5i.6 | PASS (2026-12-22, rev d6d939f) — `vitest run -c vitest.browser.config.ts tests/browser/saveNotice.browser.test.ts` |
| Nothing readable | `tests/e2e/save-recovery.spec.ts` | Collex-1s5i.6 | PASS (2026-12-22, rev 06ec01f9) — `playwright test tests/e2e/save-recovery.spec.ts` |
| Storage full | `tests/browser/saveNotice.browser.test.ts` | Collex-1s5i.3 | PASS (2026-12-22, rev d6d939f) — `vitest run -c vitest.browser.config.ts tests/browser/saveNotice.browser.test.ts` |
| Storage works again | `tests/browser/saveNotice.browser.test.ts` | Collex-1s5i.3 | PASS (2026-12-22, rev d6d939f) — `vitest run -c vitest.browser.config.ts tests/browser/saveNotice.browser.test.ts` |
| Tab closed | `tests/unit/game/leaveSave.test.ts` | Collex-1s5i.4 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/game/leaveSave.test.ts` |
| Next floor | `tests/unit/game/leaveSave.test.ts` | Collex-1s5i.4 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/game/leaveSave.test.ts` |
| Resume | `tests/e2e/save-recovery.spec.ts` | Collex-1s5i.7 | PASS (2026-12-22, rev 06ec01f9) — `playwright test tests/e2e/save-recovery.spec.ts` |
| No resume after death | `tests/e2e/save-recovery.spec.ts` | Collex-1s5i.7 | PASS (2026-12-22, rev 06ec01f9) — `playwright test tests/e2e/save-recovery.spec.ts` |
| No resume into the finale | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.10 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Unfinished prologue | `tests/unit/sim/saveRecovery.test.ts` | Collex-1s5i.10 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/saveRecovery.test.ts` |
| Reload does not farm | `tests/unit/sim/zoneRuns.test.ts` | Collex-1s5i.13 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/zoneRuns.test.ts` |
| The rest still pays | `tests/unit/sim/zoneRuns.test.ts` | Collex-1s5i.13 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/zoneRuns.test.ts` |
| Out and in again | `tests/unit/sim/zoneRuns.test.ts` | Collex-1s5i.13 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/zoneRuns.test.ts` |
| Next run | `tests/unit/sim/zoneRuns.test.ts` | Collex-1s5i.13 | PASS (2026-12-22, rev 837434b) — `vitest run tests/unit/sim/zoneRuns.test.ts` |
