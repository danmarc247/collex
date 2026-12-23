# Verification for limit-item-resale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Acquired gear | `tests/unit/sim/resaleLimits.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. A 101 Scrip purchase caps payout at 50 and limits scrap to Common yield. Both settlements match quotes. |
| Repeated upgrades | `tests/unit/sim/resaleLimits.test.ts` | Collex-abmw | Vitest passed 2026-12-23. A refused try fixes nothing; three calibrations, an ascension and a reload stay within the first quotes. `tests/browser/outpostServices.browser.test.ts` checks the warning beside the buttons. |
| Mixed inventory | `tests/unit/sim/resaleLimits.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Restored capped, legacy and found gear retain their quotes after an idle step. |
