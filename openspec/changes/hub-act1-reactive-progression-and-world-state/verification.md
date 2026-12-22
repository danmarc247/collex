

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player starts new game in Outpost-04 | Planned check in `tests/unit/sim/hubProgression.test.ts` | Collex-lmux | Pending |
| Player uses test mode skip | `tests/unit/sim/hubProgression.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — immediately completes shiftIntro and unlocks hub modules when skipIntro is true (?test=1) |
| Operator has unread dialogue | `tests/unit/sim/hubProgression.test.ts` and `tests/unit/hud/outpostLiveSync.test.ts` and `tests/unit/engine/hubNpcView.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — activates ! overhead marker and minimap pin on unlock and clears deterministically when spoken to · Pell keeps the post-run pin until dialogue finishes · toggles and pulses overhead ! diamond beacons on pell, solis, and kroll from debriefsSnap |
| Player reads operator dialogue | `tests/unit/sim/hubProgression.test.ts` and `tests/unit/hud/outpostLiveSync.test.ts` and `tests/unit/engine/hubNpcView.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — activates ! overhead marker and minimap pin on unlock and clears deterministically when spoken to · keeps ! active when clearing one of multiple unread topics until the final topic is read · Pell keeps the post-run pin until dialogue finishes · toggles and pulses overhead ! diamond beacons on pell, solis, and kroll from debriefsSnap |
| Board displays sector clear status | `tests/unit/hud/telemetryWallPanel.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 29809a55 — renders 3-zone Sector 01 clearance matrix from 0/3 through 3/3 with cleared and locked badges · saved zone clearance, boss plaque and best extraction survive a slower run |
| Capstone boss plaque updates | `tests/unit/hud/telemetryWallPanel.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 29809a55 — renders neutralized rares, Sector 01 3 canonical Zone Boss plaques, and fastest extraction duration · saved zone clearance, boss plaque and best extraction survive a slower run |
| Supply crates stack after runs | Planned check in `tests/unit/sim/hubProgression.test.ts` | Collex-lmux | Pending |
| Chronometer and countermeasure gear update | Planned check in `tests/unit/sim/hubProgression.test.ts` | Collex-lmux | Pending |

## Additional checks outside the current scenarios

- ShiftIntro Hub Integration — Planned unit test (`shiftIntro.test.ts`) and browser boot check — bead-hub-1 — Playable hub lift sequence and `?test=1` skip
- Operator Debrief Beacons — Planned unit test (`debriefBeacons.test.ts`) — bead-hub-2 — Diegetic `!` markers and minimap pins
- Telemetry and Trophy Wall Board — Planned unit test (`telemetryWall.test.ts`) — bead-hub-3 — Sector 01 wing clears and boss plaque display
- Staging Environmental Evolution — Planned unit test (`stagingEvolution.test.ts`) — bead-hub-4 — Deterministic crate stacking and gear highlights
