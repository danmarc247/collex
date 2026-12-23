# Verification: Sector 1 Progressive Lore and Hub-Exit Gate

## Scenario Mapping

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Fresh session boots with 0/3 initial lore and locked gate | `tests/unit/sim/sectorProgress.test.ts` and `tests/unit/npc/hubInteractionRouter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — Scenario: Sector 1 zones start uncleared with bossDefeated false and Outpost II locked · includes grounded Cyanotype Vault archive entry log-sector-07 and unlocks Sector 1 lore progressively · initial arrival returns each operator initial beat and lights all three beacons Former check `codexArchive.test.ts` preserved in Git at `f4c390ab`: the game never ran that code. |
| Clearing Zone 1 and Zone 2 progressively unlocks logs, beats, and diorama nodes | `tests/unit/sim/sectorProgress.test.ts` and `tests/unit/npc/hubInteractionRouter.test.ts` and `tests/unit/engine/hubLandmarks.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II · includes grounded Cyanotype Vault archive entry log-sector-07 and unlocks Sector 1 lore progressively · full Sector I progression exhausts all 14 beats deterministically across zones and death · lights up 0..3 canonical Sector 1 Zone nodes as clearance advances and shifts boss core when bossDefeated Former check `codexArchive.test.ts` preserved in Git at `f4c390ab`: the game never ran that code. |
| Clearing the final zone enters awaiting_exit_lore without opening Outpost II | `tests/unit/sim/sectorProgress.test.ts` and `tests/unit/npc/hubInteractionRouter.test.ts` and `tests/unit/engine/hubLandmarks.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II · supervisor Outpost II authorization and telemetry seal beats require all 3 Sector I zones cleared · lights up 0..3 canonical Sector 1 Zone nodes as clearance advances and shifts boss core when bossDefeated |
| Interacting with Sector 2 Transit Lift during awaiting_exit_lore returns diegetic block prompt | `tests/unit/sim/sectorProgress.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II |
| Completing Kroll authorization and telemetry seal opens Outpost II transit | `tests/unit/sim/sectorProgress.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II · Pre-exit lore gate works in reverse order (seal then Kroll), via authorizeOutpost2Exit, and stays locked before 3/3 zones |
| Save round-trip preserves gate state and every router beat resolves to an Ink knot | `tests/unit/sim/saveMigration.test.ts` and `tests/unit/story/compile.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — round-trips full extended save with locked, grantedSkills, stash, loadouts, weaponRack, hubBounties, telemetryWall, and rarityPacing · all operator beats resolve in the compiled story |

## Original test plan

- `S-01` — Initial Hub Lore and Locked Gate State — Planned unit test (Sector 1 progressive lore and gate transition suite)
- `S-02` — Progressive Zone Lore Unlocks Across 1/3 and 2/3 Clearances — Planned unit test (Sector 1 progressive lore and gate transition suite)
- `S-03` — Third Zone Clear Gate Transition to Awaiting Exit Lore — Planned unit test (Sector 1 progressive lore and gate transition suite)
- `S-04` — Diegetic Transit Lift Block Prompt in Awaiting Exit Lore — Planned unit test (Sector 1 progressive lore and gate transition suite)
- `S-05` — Mandatory Pre-Exit Lore Unlocks Authorized Open Gate — Planned unit test (Sector 1 progressive lore and gate transition suite)
- `S-06` — Save Schema Persistence and Ink Knot Parity — Planned unit test (Save schema persistence and Ink knot parity suite)

## Automated Verification Command

```bash
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH" && npx openspec validate sector1-progressive-lore-and-hub-exit-gate --strict
```

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/unit/engine/hubLandmarks.test.ts`
- `tests/unit/npc/hubInteractionRouter.test.ts`
- `tests/unit/sim/saveMigration.test.ts`
- `tests/unit/sim/sectorProgress.test.ts`
- `tests/unit/story/compile.test.ts`

## Outpost-04 transit on 23 December 2026

At `baa735af`, the first transition in `tests/e2e/sector-transitions.spec.ts` passed with seed 7, WebGL 2 and a 1440 × 900 viewport for the three-zone save. The gate lists all three cleared zones in both the [unsigned state](../../../../docs/engineering/media/outpost04-unsigned.png) and the [signed state](../../../../docs/engineering/media/outpost04-signed.png). Travel, play and restart passed.

Task 4.7 still needs an image of the three boss plaques. The gate shows zone records. The station probe has no telemetry station, and the hub shortcut list has no binding for the telemetry wall.
