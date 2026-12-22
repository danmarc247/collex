# Verification Traceability: narrative-acts-2-to-5-ink

Verified Act II / Outpost II (`hub_foundry`) test targets (the first four rows; the later rows cover Outposts III to V):
- Unit suite: `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`
- Browser suite: `tests/browser/narrativeAct2.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Operator triad dialog branch | `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II Outpost II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Faction choice selection | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Intercom dispatch activation | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Act II PASSED 2026-12-21 (c7d0e8d+local); Acts III-V deferred |
| Ending resolution | `tests/unit/story/spec.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Greeting at a later outpost | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Outpost scene | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Zone entry | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Closing scene | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Gate before the last gate is open | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Gate after the last gate is open | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Umbrella already given | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Bedroom plan already seen | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Closing talk after the renewal | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Night writer revealed late | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Early choices remembered | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Old save | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-swlg.2 | PASSED 2026-12-21 (unit run) |
| Every scene is told | `tests/unit/npc/outpostTalks.test.ts` | Collex-orim | PASSED 2026-12-22 (unit run) |
| Foundry line stays in the Foundry | `tests/unit/npc/outpostTalks.test.ts` | Collex-orim | PASSED 2026-12-22 (unit run) |
