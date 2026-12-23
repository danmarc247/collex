# Verification for guide-outpost-gates

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Gates | `tests/unit/game/hubNameplates.test.ts`, `tests/browser/outpostGuide.browser.test.ts` | Collex-txqo.1 | PASS (2026-12-22, 8ab9b623+local) Near and distant gates retain the beam in contextual mode. The Sector II label identifies the transit gate. |
| Foundry | `tests/unit/game/hubAccess.test.ts`, `tests/browser/outpostGuide.browser.test.ts`, `tests/e2e/sector2-foundry.spec.ts` | Collex-txqo.1 | PASS (2026-12-22, 8ab9b623+local) The campaign crossing activates Philippa, Pell, then the Foundry gate. Direct and repeat arrivals stay clear. |
The live Chromium route in `tests/e2e/zone0-tutorial-ui.spec.ts` also passed from new character selection through a postponed Kroll conversation and Pell to the Sector I gate.

Owner review 15 on 23 December 2026 — Approved. Keep gate labels.
