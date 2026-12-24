# Verification for species-speed-and-size

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Body and speed on a floor | `tests/unit/sim/speciesSpeedAndSize.test.ts` | Collex-6jn.6.2 | Vitest passed 2026-12-23: every spawn except guards in the tenement, seeds 7 and 11 |
| Drawn at the scale of the registry | `tests/browser/actors.browser.test.ts` | Collex-6jn.6.2 | Chromium passed 2026-12-23, WebGL 2: a Mite alive, as an elite and as a corpse |
| Guards and bosses | `tests/unit/sim/speciesSpeedAndSize.test.ts` | Collex-6jn.6.2 | Vitest passed 2026-12-23 |
| No body needs the wide route | `tests/unit/sim/speciesSpeedAndSize.test.ts` | Collex-6jn.6.2 | Vitest passed 2026-12-23 |
| Reach fits the body | `tests/unit/sim/speciesSpeedAndSize.test.ts` | Collex-6jn.6.2 | Vitest passed 2026-12-23: a Mite and a Juggernaut, player inside the mark and just past its end |
| Shots keep their range | `tests/unit/sim/speciesSpeedAndSize.test.ts` | Collex-6jn.6.2 | Vitest passed 2026-12-23 |

## Additional checks

- Template playthroughs (`PLAYTHROUGH=all`, 2026-12-23): 21 of 21 templates clear their Zone. Arc Technician level 1 and Vanguard Breacher level 5 died with seed 7 and cleared with seed 11; without the factors of this change both clear with seed 7.
- Not checked: flying enemies at their new size on screen, WebGPU, and the owner's judgement of size and speed (Debug → REVIEW `species-size`).
