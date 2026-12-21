# Verification Traceability: narrative-acts-2-to-5-ink

Verified Act II / Outpost II (`hub_foundry`) test targets (Acts III–V remain out of scope in this change slice):
- Unit suite: `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`
- Browser suite: `tests/browser/narrativeAct2.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Operator triad dialog branch | `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II Outpost II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Faction choice selection | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Intercom dispatch activation | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Ending resolution | Manual — Deferred Act V three-ending finale scope | Collex-swlg | Pending Act V implementation |
