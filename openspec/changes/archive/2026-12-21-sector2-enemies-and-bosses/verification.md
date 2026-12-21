# Verification Traceability: sector2-enemies-and-bosses

Verified test targets:
- Unit suite: `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2Enemies.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`
- Browser suite: `tests/browser/enemies.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Capstone Boss phase transition | `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/enemies.browser.test.ts` | Collex-nyuc.6, Collex-nyuc.7, Collex-nyuc.10, Collex-nyuc.11 | PASSED 2026-12-21 (c7d0e8d+local) |
| Shielded affix absorption | `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2Enemies.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/enemies.browser.test.ts` | Collex-nyuc.4, Collex-nyuc.5 | PASSED 2026-12-21 (c7d0e8d+local) |
| Smelter heat buildup and fire attacks | `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2Enemies.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts` | Collex-nyuc.1, Collex-nyuc.2, Collex-nyuc.3 | PASSED 2026-12-21 (c7d0e8d+local) |
| Hound lunge and fluid regeneration | `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2Enemies.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts` | Collex-nyuc.1, Collex-nyuc.3 | PASSED 2026-12-21 (c7d0e8d+local) |
| Capstone boss drop generation | `tests/unit/sim/act2FoundryRoster.test.ts`, `tests/unit/sim/sector2Enemies.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts` | Collex-nyuc.8, Collex-nyuc.9 | PASSED 2026-12-21 (c7d0e8d+local) |
