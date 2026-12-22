# Verification: Sector 1 Progressive Lore and Hub-Exit Gate

## Scenario Mapping

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Fresh session boots with 0/3 initial lore and locked gate | Planned check in `tests/unit/sim/sector1Gate.test.ts` | Collex-lmux | Pending |
| Clearing Zone 1 and Zone 2 progressively unlocks logs, beats, and diorama nodes | Planned check in `tests/unit/sim/sector1Gate.test.ts` | Collex-lmux | Pending |
| Clearing the final zone enters awaiting_exit_lore without opening Outpost II | Planned check in `tests/unit/sim/sector1Gate.test.ts` | Collex-lmux | Pending |
| Interacting with Sector 2 Transit Lift during awaiting_exit_lore returns diegetic block prompt | Planned check in `tests/unit/sim/sector1Gate.test.ts` | Collex-lmux | Pending |
| Completing Kroll authorization and telemetry seal opens Outpost II transit | `tests/unit/sim/sectorProgress.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II · Pre-exit lore gate works in reverse order (seal then Kroll), via authorizeOutpost2Exit, and stays locked before 3/3 zones |
| Save round-trip preserves gate state and every router beat resolves to an Ink knot | Planned check in `tests/unit/sim/sector1Gate.test.ts` | Collex-lmux | Pending |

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
