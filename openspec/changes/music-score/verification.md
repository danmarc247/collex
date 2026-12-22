# Verification for music-score

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Empty folder | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
| One file only | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — The player resolves every slot with only default.mp3 available and retains a single full-gain loop in combat. |
| Corroded Noir | `tests/unit/audio/musicDirector.test.ts`, `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — The manifest maps corroded_noir to sector_1 and the player requests the tileset calm stem first. |
| Hub variant | `tests/unit/audio/musicDirector.test.ts`, `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Hub Foundry selects hub and makes exactly one calm override read. |
| Finale | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — wet_room_finale selects finale despite the shared stacks fallback. |
| Both stems start together | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Both looping sources start at context time 10 with combat muted. |
| Unequal lengths | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
| Walking into a fight | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Half a second at 0.5 selects combat with gain 1. At 0.35 step 29 stays calm and step 30 switches. |
| Priority | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — An awake boss at 30 m overrides 0.9 combat, while one at 30.01 m does not. |
| Flicker | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — All 600 steps alternating high and low every 18 steps stay calm. |
| Leaving combat | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Zero combat holds for 179 steps and switches to calm on step 180. |
| Dip | `tests/unit/audio/musicDirector.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Two seconds below threshold followed by 20 seconds at 0.2 preserves combat and elapsed time. |
| Calm to combat | `tests/browser/musicStems.browser.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Chromium renders combat gain 0, 0.5 and 1 at the transition, midpoint and end of the ramp. |
| Slot change | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Hub fades to 0.0001 as sector calm rises to 1 in 1.1 seconds. Stop is scheduled at 1.2 seconds with both nodes disconnected on ended. |
| Same state | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Repeated calm and same-slot requests schedule no gain changes. |
| Conversation opens | `tests/unit/audio/musicPlayerStems.test.ts`, `tests/browser/musicStems.browser.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — The player targets 0.28 from 0.7 with a 250 ms time constant. Chromium renders the expected 63 percent change at one time constant. |
| Both flags | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Dialogue plus menu retains the 0.4 dialogue factor. |
| Recovery | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Closing dialogue restores the configured volume with a 0.8 second time constant. |
| Collapse starts | `tests/unit/audio/musicDirector.test.ts`, `tests/browser/musicStems.browser.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Collapse latches silence in the director and Chromium renders zero at 350 ms even after a restart attempt. |
| Hidden tab | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
| Master and music | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Master 0.8 and music 0.5 target 0.4 on the stem bus. |
| Zero | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Clamping music to zero targets silence and suppresses all stem reads. |
| First frame | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
| Next slot prefetch | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
| Worked example | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — Two pairs of stereo 45 second buffers occupy 69120000 bytes. A third pair displaces the oldest idle pair only. |
| Eviction spares what plays | `tests/unit/audio/musicPlayerStems.test.ts` | Collex-j8q | PASS 2026-12-22 at 41582b2d — When all four resident stems play or fade, a third pair is refused with one warning and no active source stopped. |
| Live line | Planned check in `tests/unit/engine/musicSystem.test.ts` | Collex-j8q | Pending |
