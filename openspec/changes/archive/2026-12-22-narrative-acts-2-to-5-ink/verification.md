# Verification Traceability: narrative-acts-2-to-5-ink

Verified Sector II / Outpost II (`hub_foundry`) test targets (the first four rows; the later rows cover Outposts III to V):
- Unit suite: `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`
- Browser suite: `tests/browser/narrativeAct2.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Operator triad dialog branch | `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Sector II Outpost II PASSED 2026-12-21 (c7d0e8d+local) |
| Faction choice selection | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Sector II PASSED 2026-12-21 (c7d0e8d+local) |
| Intercom dispatch activation | `tests/unit/story/act2Narrative.test.ts`, `tests/browser/narrativeAct2.browser.test.ts` | Collex-swlg | Sector II PASSED 2026-12-21 (c7d0e8d+local) |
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

The owner approved the existing Outpost III–V dialogue on 22 December 2026. The 25 tests in `tests/unit/npc/outpostTalks.test.ts`, `tests/unit/hud/outpostGateBeats.test.ts` and `tests/unit/story/gateTalkHandoff.test.ts` passed. They cover arrival and zone reports, the one-time gate talks after three clears, and opening the station after the conversation ends.

## Integrated verification

On 22 December 2026 the owner approved the visuals, sound and existing dialogue. The integrated asset changes on 5fc7eba8 passed `npm run verify` with 4,164 unit tests, 601 Chromium checks, 75 Playwright checks and 173 OpenSpec validations. One unit test was skipped and one marked todo. No new traceability regressions appeared. On 2dc7f098, type checking, lint, build and an additional 195 unit, 314 Chromium and 14 Playwright checks passed. Browser evidence uses the WebGL 2 fallback. See Collex-3xxq for the review galleries and performance results.
