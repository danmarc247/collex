# Verification for prologue-onboarding-zone

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| New character owns only the issue weapon | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Dodge works without boots | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Roster and simulation agree | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| New character after playing another one | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Existing saves keep their items | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Route is longer and not straight | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Level is valid and deterministic | `tests/unit/sim/zone0-prologue-corridor.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — builds a valid corroded_noir tenement LevelData at depth 0 with a walkable start-to-exit path · places exactly 3 non-elite, non-boss enemies at least 16 m east of start with clean spacing · is strictly deterministic for any given seed |
| Hostiles sleep behind the corner | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| No field encounters in the prologue | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Dash prompt waits for the seam | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Early dodge does not use up the dash step | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Combat prompt waits for the encounter bay | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Distances between places | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Normal order | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Normal order: one vest in the step of the last kill |
| Hostiles killed before the dash | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| All hostiles die in one step | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Every seed drops it | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Every seed drops it, at the same place and with no other gear |
| Another item does not count | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Another item does not count, the vest does |
| Vest equipped | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Exit shut before the vest is equipped | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — stays shut until the vest is equipped, then completes the prologue |
| Leaving completes the prologue | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — stays shut until the vest is equipped, then completes the prologue |
| Death before the vest is picked up | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Death before the vest is picked up restarts the encounter and drops one vest |
| Reload with the vest in the bag | `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Reload with the vest in the bag resumes in the corridor without hostiles or a second vest |
| Prompt voice | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
| Zone 1 waits for the briefing | Planned check in `tests/unit/sim/prologueGuarantees.test.ts` | Collex-lmux | Pending |
