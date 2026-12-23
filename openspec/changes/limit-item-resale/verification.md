# Verification for limit-item-resale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Acquired gear | `tests/unit/sim/resaleLimits.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. A 101 Scrip purchase caps payout at 50 and limits scrap to Common yield. Both settlements match quotes. |
| Repeated upgrades | Planned check in `tests/unit/economy/economy.test.ts` | Collex-abmw | Pending |
| Mixed inventory | `tests/unit/sim/resaleLimits.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Restored capped, legacy and found gear retain their quotes after an idle step. |
