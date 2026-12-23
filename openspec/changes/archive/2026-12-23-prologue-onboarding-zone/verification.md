# Verification for prologue-onboarding-zone

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| New character owns only the issue weapon | `tests/unit/game/newGame.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — the roster and the simulation give the same kit |
| Dodge works without boots | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — a new character can dodge without boots |
| Roster and simulation agree | `tests/unit/game/newGame.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — the roster and the simulation give the same kit |
| New character after playing another one | `tests/unit/game/newGame.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — new unit while an old character is loaded |
| Existing saves keep their items | `tests/unit/game/newGame.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — a save from before the roster and an old slot keep the shared story through autosaves |
| Route is longer and not straight | `tests/unit/sim/zone0-prologue-corridor.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. 52–62 m, two bends, over 10% longer than the direct path, no straight sightline. |
| Level is valid and deterministic | `tests/unit/sim/zone0-prologue-corridor.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — builds a valid corroded_noir tenement LevelData at depth 0 with a walkable start-to-exit path · places exactly 3 non-elite, non-boss enemies at least 16 m east of start with clean spacing · is strictly deterministic for any given seed |
| Hostiles sleep behind the corner | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. All three enemies remain asleep and stationary for 600 steps. |
| No field encounters in the prologue | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. No field encounters in Zone 0, with a Sector control. |
| Dash prompt waits for the seam | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. Route line after 4 m and dash prompt at the seam. |
| Early dodge does not use up the dash step | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. An early dodge leaves the step open until a dodge at the seam. |
| Combat prompt waits for the encounter bay | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. The prompt appears in the bay before the enemies wake. |
| Distances between places | `tests/unit/sim/zone0-prologue-corridor.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. All three specified walks are at least 12 m. |
| Normal order | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Normal order: one vest in the step of the last kill |
| Hostiles killed before the dash | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| All hostiles die in one step | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. One queued explosion kills three hostiles and awards one vest, still unique on the next step. |
| Every seed drops it | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Every seed drops it, at the same place and with no other gear |
| Another item does not count | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Another item does not count, the vest does |
| Vest equipped | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — Another item does not count, the vest does |
| Exit shut before the vest is equipped | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — stays shut until the vest is equipped, then completes the prologue |
| Leaving completes the prologue | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — stays shut until the vest is equipped, then completes the prologue |
| Death before the vest is picked up | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Death before the vest is picked up restarts the encounter and drops one vest |
| Reload with the vest in the bag | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Reload with the vest in the bag resumes in the corridor without hostiles or a second vest |
| Prompt voice | `tests/unit/sim/prologueSpacing.test.ts` | Collex-2lfn | PASS 2026-12-23 at 441210d3. All step and route combinations use a single K-04 line without an east-only direction. |
| Zone 1 waits for the briefing | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — stays shut until the vest is equipped, then completes the prologue |

On 23 December 2026, the WebGL 2 walkthrough in `tests/e2e/zone0-tutorial-walk.spec.ts` at `206f6350` reached Outpost-04. See the [walkthrough pictures](../../../../docs/engineering/owner-review.md) for both corners, the vest and the gate. The production Skip Tutorial route also passed. At `441210d3`, the autonomous route completed twice with identical results, and the marker, pause menu, prompt and vest checks passed. The new REVIEW jump starts with three enemies and zero stims. Owner approval of the layout remains open.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/unit/game/newGame.test.ts`
- `tests/unit/sim/prologueGuarantees.test.ts`
- `tests/unit/sim/prologueSpacing.test.ts`
- `tests/unit/sim/zone0-prologue-corridor.test.ts`

Existing review captures include [First bend](../../../../docs/engineering/media/decisions/tutorial-3-first-corner.png), [Second bend](../../../../docs/engineering/media/decisions/tutorial-4-south-corridor.png), [Vest](../../../../docs/engineering/media/decisions/tutorial-5-drop.png), [Exit](../../../../docs/engineering/media/decisions/tutorial-6-exit.png).

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
